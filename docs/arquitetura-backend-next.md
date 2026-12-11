# Gauss — Arquitetura do Backend em Next.js (`apps/web`)

**Versão:** 0.1
**Status:** planejamento

## 1. Objetivo

Definir a arquitetura do backend do Gauss diretamente dentro de `apps/web` (Next.js App Router), eliminando a necessidade de manter `apps/server` como aplicação separada.

Este documento estabelece:

1. A divisão de responsabilidades entre **Services**, **Server Components**, **Server Actions** e **Route Handlers**.
2. A integração segura com `@gauss/db` (RLS via `withDbContext`), `@gauss/auth` (Better Auth) e `@gauss/generators` (47 geradores, seletor adaptativo 70/20/10, Elo e revisão espaçada).
3. Os fluxos de negócio das rodadas de jogo, garantindo determinismo, integridade contra fraude e baixa latência.
4. Um plano de implementação incremental focado apenas no backend (sem construção de UI).

---

## 2. Princípios e Fronteiras de Execução

Seguindo o modelo idiomático do Next.js App Router, toda lógica de negócio vive em uma camada única de serviços (`src/server/services/`), exposta por três portas de entrada conforme a natureza da operação:

| Camada                                        | Papel                                                                      | Quando usar                                                                                                                      |
| --------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **Services** (`src/server/services/`)         | Regra de negócio pura, transações `@gauss/db` e motor `@gauss/generators`. | Sempre; nenhuma lógica de banco ou Elo fica em componentes ou handlers.                                                          |
| **Server Components** (`src/app/**/page.tsx`) | Leitura inicial de dados no servidor (SSR).                                | Carregar perfil, trilhas, visão geral, detalhes de grupo/duelo, desafio do dia.                                                  |
| **Server Actions** (`src/server/actions/`)    | Mutações iniciadas pela UI autenticada.                                    | Iniciar sessão, enviar resposta, avançar trilha, criar/entrar em grupo ou duelo.                                                 |
| **Route Handlers** (`src/app/api/**`)         | Auth, chamadas externas e leituras dinâmicas no cliente.                   | Better Auth (`/api/auth/[...all]`), crons/webhooks, busca com debounce, scroll infinito (TanStack Query) e polling/SSE de duelo. |

### Regras arquiteturais

- **Isolamento `server-only`:** todo módulo em `src/server/` deve importar `"server-only"` para impedir vazamento acidental para bundles cliente.
- **Nunca confiar no cliente para gabaritos:** `expected_answer`, `accepted_answers` e `explanation` **não** são enviados ao cliente antes da submissão da resposta. Como os geradores são determinísticos por `(seed, generatorId, level, sequenceIndex, recentKeys)`, o servidor valida a resposta e só devolve `expectedAnswer` e `explanation` após a submissão.
- **RLS obrigatório:** toda operação de usuário passa por `withDbContext(db, ctx, ...)` com `ctx = { userId, role: "user" }`. Operações administrativas ou de sistema (ex.: cron do Desafio do Dia) usam `role: "admin"` exclusivamente em endpoints protegidos.

---

## 3. Dependências e Infraestrutura em `apps/web`

### 3.1. Dependências do workspace

Adicionar ao `apps/web/package.json`:

- `@gauss/db`: `workspace:*`
- `@gauss/auth`: `workspace:*`
- `@gauss/generators`: `workspace:*`
- `server-only`: garante isolamento de código servidor.
- `@tanstack/react-query`: apenas quando os hooks clientes consumirem os Route Handlers dinâmicos.

### 3.2. Variáveis de ambiente (`apps/web/.env.schema`)

Consolidar em `apps/web` as variáveis que antes ficavam divididas com `apps/server`:

- `DATABASE_URL` (pooled Neon, runtime `gauss_runtime`)
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `CORS_ORIGIN`
- `CRON_SECRET` (autenticação de rotas `/api/cron/*`)

### 3.3. Módulos base (`src/server/`)

- **`src/server/db.ts`:** instancia `createDb` usando singleton em `globalThis` durante desenvolvimento (evita exaustão de conexões no HMR do Next.js com Neon).
- **`src/server/auth.ts`:** instancia `createAuth` de `@gauss/auth` adicionando o plugin `nextCookies()` de `better-auth/next-js`, permitindo que Server Actions e Server Components manipulem cookies de sessão nativamente.
- **`src/server/session.ts`:** usa `React.cache()` para deduplicar `getSession()` dentro da mesma requisição RSC:
  - `getServerSession()`: retorna sessão ou `null`.
  - `requireSession()`: retorna sessão ou lança `UnauthorizedError` (em Actions/APIs) / `redirect("/login")` (em RSC).
  - `getDbContext()`: retorna `{ userId: session.user.id, role: session.user.role === "admin" ? "admin" : "user" }`.
- **`src/server/errors.ts`:** erros tipados (`UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `ValidationError`) mapeados para status HTTP nos Route Handlers e objetos `{ ok: false, error }` nas Server Actions.

---

## 4. Estrutura de Pastas Proposta

```text
apps/web/src/
  app/
    api/
      auth/[...all]/route.ts         # Handler do Better Auth
      health/route.ts                # Healthcheck externo
      cron/daily-challenge/route.ts  # Geração/garantia do desafio do dia
      history/attempts/route.ts      # Paginação infinita de tentativas (TanStack Query)
      achievements/route.ts          # Paginação infinita de conquistas (TanStack Query)
      groups/search/route.ts         # Busca com debounce de grupos públicos
      duels/[duelId]/state/route.ts  # Polling de estado/placar do duelo ao vivo
  server/
    db.ts
    auth.ts
    session.ts
    errors.ts
    services/
      onboarding.ts                  # Criação de player_profile + 28 skill_state + placement
      gameplay.ts                    # Sessões, seleção adaptativa, avaliação e persistência
      tracks.ts                      # Trilhas, passos e desbloqueio
      daily-challenge.ts             # Desafio do dia e registro de resultado
      duels.ts                       # Criação, entrada e finalização de duelos
      groups.ts                      # Salas de estudo, convite e sessões de grupo
      achievements.ts                # Verificação e concessão de conquistas
      history.ts                     # Relatórios e histórico
    actions/
      placement.actions.ts
      gameplay.actions.ts
      tracks.actions.ts
      duels.actions.ts
      groups.actions.ts
```

---

## 5. Fluxos Críticos e Integração com `@gauss/generators` e `@gauss/db`

### 5.1. Onboarding e Nivelamento (`onboarding.ts`)

1. No primeiro acesso autenticado (`getPlayerProfile` retorna `null`), `ensurePlayerInitialized(db, ctx)` cria `player_profile` e inicializa as **28 linhas** de `skill_state` (alinhadas a `SKILL_IDS` com `rating: 1.5`, `mastery: 0.125`).
2. `startPlacementSession`: cria uma `game_session` (`mode: "placement"`, `seed` aleatória inteira) e retorna a sequência de **10 exercícios** via `generatePlacementSequence(seed)` (sem enviar `expected_answer`).
3. `completePlacement`: avalia as 10 respostas, aplica `applyPlacementResults(model, observations)` de `@gauss/generators`, atualiza `skill_state` por área, marca `player_profile.placementCompletedAt` e concede a conquista `placement_completed`.

### 5.2. Rodada de Treino Adaptativo (`gameplay.ts`)

1. **Iniciar sessão (`startTrainingSession`):**
   - Cria `game_session` (`mode: "treino"`, `seed` inteira, `status: "active"`).
2. **Sortear próximo exercício (`getNextExerciseForSession`):**
   - Lê `getSkillStatesForSelection` + `getRecentStructureKeys(20)` de `@gauss/db`.
   - Reconstrói `PlayerModel` em memória e chama `selectNextExercise(model, { seed: session.seed, sequenceIndex: session.totalCount, focusArea })`.
   - Devolve ao cliente apenas os campos públicos do exercício (`exercise_id`, `generator_id`, `skill_id`, `challenge_type`, `level`, `statement`, `answer_type`, `parameters` filtrados por uma whitelist por gerador e `options` já embaralhadas com a resposta correta, sem `expected_answer`, `explanation`, `accepted_answers` ou distratores separados).
3. **Submeter resposta (`submitExerciseAnswer`):**
   - O servidor re-gera o exercício exatamente com `(session.seed, generatorId, level, sequenceIndex, recentKeys)` **ou** lê o snapshot pendente da sessão, garantindo que o gabarito nunca veio do cliente.
   - Chama `evaluateAndUpdatePlayer(model, { exercise, answer, timeMs })` (que já trata `conta_direta`, `estimativa` com proximidade, `quebra_cabeca`, `boolean`, etc.).
   - Dentro de **uma única transação `withDbContext`**:
     - `recordAttempt(...)` em `exercise_attempt` (com `estimationAccuracy` quando `challenge_type === "estimativa"`);
     - `upsertSkillState(...)` para a habilidade praticada (e relacionadas ajustadas);
     - `updateGeneratorStat(...)` para recalibração global;
     - Atualiza `game_session` (`score`, `correctCount`, `totalCount`);
     - Atualiza `player_profile` (`totalPoints`, `currentStreakDays`/`longestStreakDays` conforme `lastPlayedOn`, `league`);
     - Roda `checkAndAwardAchievements(...)`.
   - Retorna `{ correct, accuracy, points, explanation, expectedAnswer, newRating, unlockedAchievements }`.

### 5.3. Trilhas (`tracks.ts`)

- Leitura inicial nos Server Components via `listPublishedTracks` e `getTrackWithProgress`.
- Ao iniciar um passo de `pratica` ou `desafio`, abre uma `game_session` (`mode: "trilha"`), usando `track_step.config.generatorIds` e `track_step.targetLevel`.
- Ao concluir o passo `desafio` com acurácia `>= minAccuracy` (padrão `0.8`), atualiza `user_track_progress.currentStepIndex` (e `completedAt` se for o último passo) e verifica conquistas (`first_track_completed`, `area_*_master`).

### 5.4. Desafio do Dia (`daily-challenge.ts`)

- `getOrCreateDailyChallenge(date)`: se não existir linha para `CURRENT_DATE`, gera determinísticamente uma `seed` a partir da data (ex.: `YYYYMMDD` + salt) com `role: "admin"` (ou via cron `/api/cron/daily-challenge` à 00:00).
- Os exercícios são gerados deterministicamente por `generateSharedSequenceExercise(challenge.seed, "desafio_do_dia", sequenceIndex)`, garantindo a mesma sequência para todos os jogadores.
- Ao finalizar a `game_session` (`mode: "desafio_do_dia"`), insere em `daily_challenge_result` e concede `daily_first`.

### 5.5. Duelos (`duels.ts`) e Salas de Grupo (`groups.ts`)

- **Duelo:** `createDuel` cria `duel` com `seed` aleatória e `status: "pending"`; `joinDuel` cria `game_session` (`mode: "duelo"`) + `duel_participant`; quando todos entram (ou host inicia), muda para `"active"`. Todos jogam os mesmos `questionCount` exercícios via `generateSharedSequenceExercise(duel.seed, "duelo", sequenceIndex)`. O placar ao vivo é consultado via `GET /api/duels/[duelId]/state` com TanStack Query.
- **Grupos:** `createGroup` gera `slug` e `inviteCode` únicos e adiciona o dono em `group_member` (`role: "owner"`). `joinGroupByInviteCode` usa a função/fluxo seguro de entrada no grupo.

---

## 6. Pré-requisito de Banco para Rankings (RLS)

Conforme documentado na Seção 4 de [queries-e-indices.md](file:///home/carlos/dev/gauss/docs/queries-e-indices.md), as queries de ranking cross-user (`getLeagueLeaderboard`, `getDailyLeaderboard`) e listagens de grupo para membros comuns (`listGroupMembers`, `getGroupLeaderboard`, `listGroupSessions`) estão marcadas com `@requires-rls-view`.

Antes de expor essas telas para usuários comuns (`role: "user"`), será necessário adicionar uma migration em `@gauss/db` com **views ou funções `SECURITY DEFINER`** (ex.: `app_private.get_daily_leaderboard`, `app_private.get_league_leaderboard`) que exponham apenas colunas públicas (`name`, `handle`, `score`, `total_time_ms`, `league`), sem nunca usar `role: "admin"` em rotas públicas.

---

## 7. Mapeamento de Entrypoints

| Caso de uso                               | Tipo              | Arquivo alvo                                           |
| ----------------------------------------- | ----------------- | ------------------------------------------------------ |
| Auth (login, cadastro, sessão, logout)    | Route Handler     | `src/app/api/auth/[...all]/route.ts`                   |
| Healthcheck                               | Route Handler     | `src/app/api/health/route.ts`                          |
| Cron Desafio do Dia                       | Route Handler     | `src/app/api/cron/daily-challenge/route.ts`            |
| Histórico de tentativas (scroll infinito) | Route Handler     | `src/app/api/history/attempts/route.ts`                |
| Conquistas (scroll infinito)              | Route Handler     | `src/app/api/achievements/route.ts`                    |
| Busca de grupos públicos (debounce)       | Route Handler     | `src/app/api/groups/search/route.ts`                   |
| Estado/placar do duelo ao vivo            | Route Handler     | `src/app/api/duels/[duelId]/state/route.ts`            |
| Iniciar/submeter/finalizar sessão         | Server Actions    | `src/server/actions/gameplay.actions.ts`               |
| Iniciar/concluir nivelamento              | Server Actions    | `src/server/actions/placement.actions.ts`              |
| Avançar passo na trilha                   | Server Action     | `src/server/actions/tracks.actions.ts`                 |
| Criar/entrar/iniciar duelo                | Server Actions    | `src/server/actions/duels.actions.ts`                  |
| Criar/entrar em grupo                     | Server Actions    | `src/server/actions/groups.actions.ts`                 |
| Carregamento inicial de páginas           | Server Components | `src/app/**/page.tsx` chamando `src/server/services/*` |

---

## 8. Plano de Implementação (Somente Backend)

1. **Fase 1 — Base e Auth no `apps/web`:**
   - Adicionar `@gauss/db`, `@gauss/auth`, `@gauss/generators` e `server-only` em `apps/web/package.json`.
   - Configurar `src/server/db.ts`, `src/server/auth.ts` (`nextCookies()`), `src/server/session.ts`, `src/server/errors.ts` e `/api/auth/[...all]/route.ts`.
   - Atualizar `.env.schema` e validar `check-types`.
2. **Fase 2 — Núcleo do Jogo (Services + Actions):**
   - Implementar `onboarding.ts`, `gameplay.ts`, `tracks.ts`, `achievements.ts` e `history.ts`.
   - Expor as Server Actions correspondentes com validação Zod e testes de integração.
3. **Fase 3 — Modos Sociais + Views de Ranking:**
   - Criar migration de views/funções `SECURITY DEFINER` no `@gauss/db` para rankings cross-user.
   - Implementar `daily-challenge.ts`, `duels.ts`, `groups.ts` e os Route Handlers de busca, scroll infinito, cron e duelo.
4. **Fase 4 — Limpeza:**
   - Remover ou arquivar `apps/server` após validar que `apps/web` cobre 100% do backend.
