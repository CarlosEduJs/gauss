# Gauss — Especificação de Índices e Camada de Queries

**Versão:** 0.1
**Status:** proposta (índices e queries ainda não implementados)

## 1. Objetivo

Definir, antes da implementação:

1. A **camada de queries** de `packages/db`, organizada por domínio, tipada e segura em relação a RLS, pronta para ser consumida pelo servidor e pelo web.
2. O **catálogo de índices recomendados** para os padrões de acesso dessas queries, com justificativa, incluindo redundâncias a remover.

Esta etapa é **somente documental**: nenhuma alteração de schema ou migration é feita aqui. A implementação dos índices e dos módulos de query acontece numa etapa seguinte.

## 2. Escopo

### 2.1. Dentro do escopo

- Convenções de assinatura, contexto, DTOs e paginação.
- Catálogo de queries por domínio: perfil/progresso, trilhas, desafio do dia/ranking, duelos, grupos/salas, seletor adaptativo e histórico/relatório.
- Recomendação de índices (compostos, parciais, `DESC`, únicos) e remoção de redundâncias.
- Estratégia de acesso cruzado sob RLS (leaderboards).

### 2.2. Fora do escopo (nesta etapa)

- Editar `packages/db/src/schema/*.ts`.
- Gerar/aplicar migrations (`drizzle-kit generate`/`migrate`).
- Implementar as funções de query.
- Alterar policies de RLS.

## 3. Convenções da camada de queries

### 3.1. Localização e organização

```
packages/db/src/queries/
  index.ts              # barrel de exports públicos
  profile.ts            # perfil, progresso, skills, conquistas, ranking de liga
  tracks.ts             # trilhas, passos e progresso do usuário
  daily-challenge.ts    # desafio do dia, resultado e ranking
  duels.ts              # duelos, participantes e ranking
  groups.ts             # grupos/salas, membros, sessões e ranking do grupo
  adaptive.ts           # leitura/escrita para o seletor 70/20/10
  history.ts            # tentativas, relatório de habilidades e evolução
```

Regras:

- Um módulo por domínio, sem dependência circular entre módulos.
- `queries/index.ts` exporta apenas o que é API pública; helpers internos ficam privados ao módulo.
- Queries de leitura não devem abrir transação de escrita quando puderem evitar; o helper `withDbContext` atual abre transação (ver 3.5).

### 3.2. Assinatura padrão

Toda query recebe o banco, o contexto e um objeto de entrada, devolvendo um DTO explícito:

```ts
export interface DbContext {
	userId?: string | null;
	role?: "anon" | "user" | "admin";
}

export async function getX(
	db: Database,
	ctx: DbContext,
	input: GetXInput,
): Promise<GetXOutput>;
```

- `ctx.userId` é obrigatório para qualquer query "do usuário"; a função lança erro se ausente.
- `ctx.role` padrão `"user"` para queries autenticadas e `"admin"` apenas em operações administrativas explícitas.
- Nunca aceitar SQL/colunas arbitrárias vindas do consumidor (sem ordenação dinâmica fora de uma allowlist).

### 3.3. DTOs explícitos

- Cada query exporta os tipos `...Input`/`...Output`.
- Não vazar linhas cruas de tabelas nem tipos internos de relations para o consumidor.
- Campos sensíveis (ex.: `account.password`, tokens) nunca entram em DTO.

### 3.4. Paginação e ordenação

- **Listas históricas** (tentativas, conquistas, sessões): cursor-based.
  - Entrada: `{ cursor?: string; limit?: number }` (limite padrão 20, máximo 100).
  - Saída: `{ items: T[]; nextCursor: string | null }`.
  - Cursor opaco codificando `(createdAt, id)` ou `(startedAt, id)` conforme a ordenação.
- **Rankings**: `limit`/`offset` com limite padrão 50 e máximo 200.
- Ordenações sempre determinísticas; empates desempatados por coluna estável (ex.: `total_time_ms`, `user_id`).

### 3.5. Uso de RLS via `withDbContext`

Todas as queries rodam dentro de `withDbContext(db, ctx, fn)`, que executa `set_config('app.user_id', ...)` e `set_config('app.role', ...)` em escopo de transação (`SET LOCAL`). Isso garante que as policies de RLS sejam aplicadas.

Observações:

- `withDbContext` hoje sempre abre uma transação de leitura/escrita. Para leituras puras, avaliar (etapa futura) um `withDbContext` com `accessMode: "read only"` para reduzir custo.
- Queries administrativas devem usar `role: "admin"` e ficar restritas a rotas/commands de admin.

## 4. RLS × queries: acesso cruzado e rankings

As policies atuais limitam bastante a leitura de dados de terceiros. Isso impacta diretamente os rankings e alguns relatórios:

| Tabela                   | Policy atual de SELECT            | Consequência                                        |
| ------------------------ | --------------------------------- | --------------------------------------------------- |
| `player_profile`         | próprio usuário ou admin          | ranking de liga não funciona para `role: "user"`    |
| `daily_challenge_result` | próprio usuário ou admin          | ranking do desafio não funciona para `role: "user"` |
| `duel_participant`       | participantes do duelo ou admin   | ranking do duelo só para participantes              |
| `game_session` (grupo)   | dono, admin ou **admin do grupo** | membros comuns não veem sessões do grupo            |
| `skill_state`            | próprio usuário ou admin          | correto para o seletor individual                   |

Estratégias recomendadas (a decidir na implementação):

1. **Views de leitura** expondo apenas colunas agregadas/seguras (ex.: `leaderboard_daily`, `leaderboard_league`, `leaderboard_group`), com `security_invoker` ou RLS própria.
2. **Funções `SECURITY DEFINER`** dedicadas a ranking (ex.: `app_private.get_daily_leaderboard(date, limit, offset)`), no mesmo padrão de `join_group`/`award_achievement`, com `GRANT EXECUTE` apenas para `gauss_runtime` e validação de acesso dentro da função.
3. **Policies de SELECT específicas** para leitura agregada, sempre restritas às colunas necessárias via view.

Regra: **não** usar `role: "admin"` em endpoints públicos para "furar" RLS. Rankings públicos devem passar por uma view/função dedicada.

Enquanto isso não é decidido, as queries de ranking ficam marcadas como `@requires-rls-view` na spec e não devem ser expostas a usuários comuns.

## 5. Catálogo de queries

Legenda de acesso:

- `self` — só o próprio usuário (compatível com RLS atual).
- `participant` — participante do duelo/grupo (compatível com RLS atual).
- `cross-user` — precisa de view/função de ranking (ver Seção 4).

### 5.1. `profile.ts`

| Query                  | Acesso     | Entrada                       | Saída                                                        | Tabelas / ordenação                                           |
| ---------------------- | ---------- | ----------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- |
| `getPlayerProfile`     | self       | —                             | perfil + dados básicos do usuário                            | `player_profile`, `user`                                      |
| `getPlayerOverview`    | self       | —                             | perfil, posição na liga, total de conquistas, skills em foco | `player_profile`, `skill_state`, `user_achievement`           |
| `listSkillStates`      | self       | `{ weakSpotOnly?: boolean }`  | lista de `SkillStateDTO`                                     | `skill_state` por `skill_id`                                  |
| `listWeakSkills`       | self       | `{ limit?: number }`          | skills com `weak_spot = true`                                | `skill_state` por `mastery` asc                               |
| `listUserAchievements` | self       | `{ cursor?, limit? }`         | página de conquistas obtidas                                 | `user_achievement` join `achievement` por `earned_at` desc    |
| `getLeagueLeaderboard` | cross-user | `{ league, limit?, offset? }` | ranking da liga                                              | `player_profile` por `total_points` desc (índice recomendado) |

### 5.2. `tracks.ts`

| Query                   | Acesso | Entrada               | Saída                                     | Tabelas / ordenação                                      |
| ----------------------- | ------ | --------------------- | ----------------------------------------- | -------------------------------------------------------- |
| `listPublishedTracks`   | self   | `{ limit?, offset? }` | trilhas publicadas com contagem de passos | `track` (`published = true`) por `order_index`           |
| `getTrackBySlug`        | self   | `{ slug }`            | trilha + passos ordenados                 | `track`, `track_step` por `step_index`                   |
| `getTrackWithProgress`  | self   | `{ slug }`            | trilha, passos e progresso do usuário     | `track`, `track_step`, `user_track_progress`             |
| `listUserTrackProgress` | self   | `{ cursor?, limit? }` | progresso por trilha                      | `user_track_progress` join `track` por `updated_at` desc |
| `getNextTrackStep`      | self   | `{ trackId }`         | próximo passo não concluído               | `track_step`, `user_track_progress`                      |

### 5.3. `daily-challenge.ts`

| Query                     | Acesso     | Entrada                            | Saída                                               | Tabelas / ordenação                                                                 |
| ------------------------- | ---------- | ---------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `getDailyChallengeByDate` | self       | `{ date }`                         | desafio (respeita `challenge_date <= current_date`) | `daily_challenge`                                                                   |
| `getUserDailyResult`      | self       | `{ challengeId }`                  | resultado do usuário para o desafio                 | `daily_challenge_result`                                                            |
| `getDailyLeaderboard`     | cross-user | `{ challengeId, limit?, offset? }` | ranking do dia                                      | `daily_challenge_result` por `score` desc, `total_time_ms` asc (índice recomendado) |

### 5.4. `duels.ts`

| Query                  | Acesso      | Entrada                        | Saída                                    | Tabelas / ordenação                                                           |
| ---------------------- | ----------- | ------------------------------ | ---------------------------------------- | ----------------------------------------------------------------------------- |
| `getDuel`              | participant | `{ duelId }`                   | duelo + host                             | `duel`, `user`                                                                |
| `listUserDuels`        | self        | `{ status?, cursor?, limit? }` | duelos do usuário (host ou participante) | `duel`, `duel_participant` por `created_at` desc                              |
| `listDuelParticipants` | participant | `{ duelId }`                   | participantes + sessão                   | `duel_participant`, `game_session`                                            |
| `getDuelLeaderboard`   | participant | `{ duelId, limit?, offset? }`  | ranking do duelo                         | `duel_participant` por `score` desc, `total_time_ms` asc (índice recomendado) |

### 5.5. `groups.ts`

| Query                  | Acesso      | Entrada                        | Saída                              | Tabelas / ordenação                                       |
| ---------------------- | ----------- | ------------------------------ | ---------------------------------- | --------------------------------------------------------- |
| `listUserGroups`       | self        | `{ cursor?, limit? }`          | grupos do usuário (dono ou membro) | `study_group`, `group_member` por `name`                  |
| `getGroupBySlug`       | participant | `{ slug }`                     | grupo + papel do usuário           | `study_group`, `group_member`                             |
| `getGroupByInviteCode` | self        | `{ inviteCode }`               | grupo para pré-visualizar entrada  | `study_group`                                             |
| `listGroupMembers`     | participant | `{ groupId, cursor?, limit? }` | membros + papel                    | `group_member`, `user` por `joined_at`                    |
| `getGroupLeaderboard`  | participant | `{ groupId, limit?, offset? }` | ranking do grupo                   | `game_session` agregado por usuário                       |
| `listGroupSessions`    | participant | `{ groupId, cursor?, limit? }` | sessões recentes do grupo          | `game_session` por `started_at` desc (índice recomendado) |

> `listGroupMembers`, `getGroupLeaderboard` e `listGroupSessions` dependem de ajuste de RLS para membros comuns (ver Seção 4).

### 5.6. `adaptive.ts`

Contrato de leitura para o seletor descrito em `docs/grafo-e-seletor-adaptativo.md`.

| Query                         | Acesso | Entrada                                                | Saída                                                             | Tabelas / ordenação                      |
| ----------------------------- | ------ | ------------------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------- |
| `getSkillStatesForSelection`  | self   | —                                                      | todos os `skill_state` do usuário                                 | `skill_state` por `skill_id`             |
| `getReviewQueue`              | self   | `{ limit? }`                                           | habilidades em revisão (`rounds_until_review` baixo, `weak_spot`) | `skill_state` (índice recomendado)       |
| `getGeneratorStats`           | self   | `{ generatorIds: string[], level?: Level }`            | estatísticas agregadas por gerador/nível                          | `generator_stat`                         |
| `getRecentStructureKeys`      | self   | `{ limit?: number }`                                   | chaves recentes para evitar repetição                             | `exercise_attempt` por `created_at` desc |
| `recordAttempt` (write)       | self   | `AttemptInput`                                         | tentativa criada                                                  | `exercise_attempt`                       |
| `upsertSkillState` (write)    | self   | `SkillStateUpdate`                                     | estado atualizado                                                 | `skill_state` (upsert por PK)            |
| `updateGeneratorStat` (write) | self   | `{ generatorId, level, correct, timeMs, performance }` | média atualizada                                                  | `generator_stat` (upsert por PK)         |

> Escritas devem ocorrer na mesma transação de `withDbContext` para manter consistência entre `exercise_attempt`, `skill_state` e `generator_stat`.

### 5.7. `history.ts`

| Query                  | Acesso | Entrada                                       | Saída                                    | Tabelas / ordenação                            |
| ---------------------- | ------ | --------------------------------------------- | ---------------------------------------- | ---------------------------------------------- |
| `listExerciseAttempts` | self   | `{ skillId?, generatorId?, cursor?, limit? }` | página de tentativas                     | `exercise_attempt` por `created_at` desc, `id` |
| `getSkillReport`       | self   | `{ skillId }`                                 | acurácia, tempo médio, streak e evolução | `exercise_attempt`, `skill_state`              |
| `getAccuracyBySkill`   | self   | `{ from?, to? }`                              | acurácia por `skill_id`                  | `exercise_attempt` agregado                    |
| `getProgressOverTime`  | self   | `{ skillId?, from?, to?, bucket? }`           | série temporal de acurácia/pontos        | `exercise_attempt` agregado por dia/semana     |

## 6. Catálogo de índices recomendados

Os índices abaixo cobrem os padrões de acesso da Seção 5. Nomes seguem o padrão existente (`tabela_coluna_idx`). Nenhum é aplicado nesta etapa.

### 6.1. Novos índices

| Tabela                   | Índice                                                | Definição                                             | Queries atendidas                       |
| ------------------------ | ----------------------------------------------------- | ----------------------------------------------------- | --------------------------------------- |
| `player_profile`         | `player_profile_league_points_idx`                    | `(league, total_points DESC)`                         | `getLeagueLeaderboard`                  |
| `player_profile`         | `player_profile_totalPoints_idx`                      | `(total_points DESC)`                                 | ranking global / overview               |
| `daily_challenge_result` | `daily_challenge_result_challenge_rank_idx`           | `(daily_challenge_id, score DESC, total_time_ms ASC)` | `getDailyLeaderboard`                   |
| `duel_participant`       | `duel_participant_duel_rank_idx`                      | `(duel_id, score DESC, total_time_ms ASC)`            | `getDuelLeaderboard`                    |
| `game_session`           | `game_session_userId_mode_status_idx`                 | `(user_id, mode, status)`                             | `listUserDuels`, sessões por modo       |
| `game_session`           | `game_session_groupId_startedAt_idx`                  | `(study_group_id, started_at DESC)`                   | `listGroupSessions`                     |
| `exercise_attempt`       | `exercise_attempt_gameSessionId_sequenceIndex_unique` | `UNIQUE (game_session_id, sequence_index)`            | ordem/unicidade da sessão               |
| `exercise_attempt`       | `exercise_attempt_userId_generatorId_createdAt_idx`   | `(user_id, generator_id, created_at DESC)`            | `listExerciseAttempts` (filtro gerador) |
| `exercise_attempt`       | `exercise_attempt_skillId_createdAt_idx`              | `(skill_id, created_at DESC)`                         | `getAccuracyBySkill`, recalibração      |
| `exercise_attempt`       | `exercise_attempt_generatorId_level_createdAt_idx`    | `(generator_id, level, created_at DESC)`              | recalibração por janela                 |
| `skill_state`            | `skill_state_userId_weakSpot_partial_idx`             | `(user_id) WHERE weak_spot`                           | `listWeakSkills`                        |
| `skill_state`            | `skill_state_userId_roundsUntilReview_idx`            | `(user_id, rounds_until_review)`                      | `getReviewQueue`                        |
| `skill_state`            | `skill_state_skillId_idx`                             | `(skill_id)`                                          | analytics global                        |
| `duel`                   | `duel_status_createdAt_idx`                           | `(status, created_at DESC)`                           | duelos pendentes                        |
| `study_group`            | `study_group_visibility_idx`                          | `(visibility) WHERE visibility = 'public'`            | busca de grupos públicos                |
| `group_member`           | `group_member_studyGroupId_role_idx`                  | `(study_group_id, role)`                              | admins do grupo                         |
| `account`                | `account_providerId_accountId_unique`                 | `UNIQUE (provider_id, account_id)`                    | lookup do Better Auth                   |
| `session`                | `session_expiresAt_idx`                               | `(expires_at)`                                        | limpeza de sessões expiradas            |

### 6.2. Redundâncias e substituições

| Índice existente                             | Ação                 | Motivo                                                                                                          |
| -------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------- |
| `skill_state_userId_idx`                     | remover              | prefixo da PK `(user_id, skill_id)`; a PK já cobre `user_id`                                                    |
| `daily_challenge_result_challenge_score_idx` | substituir           | versão atual `(daily_challenge_id, score ASC)` não cobre ordenação `score DESC, total_time_ms ASC`              |
| `exercise_attempt_generatorId_level_idx`     | avaliar consolidação | pode ser absorvido por `exercise_attempt_generatorId_level_createdAt_idx` se a janela temporal for sempre usada |

### 6.3. Referência Drizzle (não aplicar agora)

```ts
// profile.ts (exemplo)
index("player_profile_league_points_idx").on(
	table.league,
	table.totalPoints.desc(),
),
index("player_profile_totalPoints_idx").on(table.totalPoints.desc()),

// skill_state.ts (exemplo de índice parcial)
index("skill_state_userId_weakSpot_partial_idx")
	.on(table.userId)
	.where(sql`${table.weakSpot}`),
```

Ao implementar, gerar a migration com `bun run db:generate` em `packages/db` e revisar o SQL antes do `db:migrate`.

## 7. Estratégia de rollout

1. **Esta etapa:** publicar esta spec e validar os contratos de query.
2. **Índices:** adicionar definições no schema Drizzle, `drizzle-kit generate`, revisar SQL, aplicar em ambiente de desenvolvimento e medir `EXPLAIN` das queries mais críticas.
3. **Queries:** implementar os módulos por domínio, começando por `profile`, `tracks`, `adaptive` e `history` (compatíveis com RLS atual), deixando rankings para depois da decisão de view/função da Seção 4.
4. **RLS de ranking:** implementar views/funções `SECURITY DEFINER` e ajustar as queries `cross-user`.
5. **Testes:** cobrir cada query com dados de seed e verificar que `role: "user"` não acessa dados de terceiros indevidamente.

## 8. Próximos passos

- Revisar e aprovar este documento.
- Implementar os índices da Seção 6.1 e remover redundâncias da Seção 6.2.
- Implementar `packages/db/src/queries/` conforme a Seção 5.
- Definir a estratégia de acesso cruzado (Seção 4) antes de expor rankings.
