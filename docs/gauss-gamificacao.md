# Gauss — Sistema de gamificação

**Versão:** 0.1  
**Status:** proposta de produto e arquitetura  
**Escopo:** progressão, conquistas, medalhas, emblemas, patentes, recompensas, avatares e integração com o perfil do jogador

## 1. Direção do sistema

A gamificação do Gauss deve tornar o progresso visível sem desviar o foco do aprendizado. O jogador precisa perceber que está desenvolvendo senso numérico, reconhecendo padrões e recuperando pontos fracos.

O sistema deve valorizar domínio, consistência e evolução pessoal. A velocidade entra como um componente secundário da pontuação competitiva.

A separação central é esta:

| Sistema    | O que representa                                  |
| ---------- | ------------------------------------------------- |
| Domínio    | Quanto o jogador aprendeu em cada habilidade      |
| XP         | Quanto o jogador participou e avançou             |
| Patente    | Estágio permanente de desenvolvimento             |
| Liga       | Desempenho competitivo em um período              |
| Conquista  | Um objetivo específico realizado                  |
| Medalha    | O grau de uma conquista                           |
| Emblema    | A representação visual de uma conquista ou status |
| Recompensa | Um item cosmético ou recurso desbloqueável        |
| Avatar     | A identidade visual escolhida pelo jogador        |

O `skill_state` continua sendo a fonte de verdade do domínio. XP, conquistas e itens não devem substituir o modelo adaptativo de habilidades.

## 2. Objetivos

### 2.1. Objetivos do jogador

- entender o próprio progresso;
- receber reconhecimento por comportamentos úteis;
- ter metas curtas e metas de longo prazo;
- personalizar a identidade no perfil;
- comparar desempenho sem confundir competição com aprendizagem;
- voltar ao jogo depois de uma pausa sem sentir que perdeu todo o progresso.

### 2.2. Objetivos do produto

- aumentar a frequência de prática;
- incentivar a revisão de habilidades fracas;
- dar visibilidade às cinco áreas do Gauss;
- criar motivos para explorar todos os tipos de desafio;
- tornar o perfil uma representação do caminho matemático do jogador;
- permitir novas coleções de SVG sem alterar o código principal.

## 3. Princípios de design

### 3.1. A recompensa deve apontar para uma ação boa

O sistema deve recompensar estudar, revisar, dominar uma habilidade, concluir uma trilha e melhorar o próprio desempenho.

Evite dar mais valor a ações que favorecem chute, repetição mecânica ou uso excessivo do cronômetro.

### 3.2. O domínio não pode ser comprado

Itens cosméticos podem ser comprados com uma moeda interna. Domínio, patente e posição competitiva devem continuar ligados ao desempenho real.

### 3.3. A derrota não apaga a história

Uma sequência atual pode ser interrompida. Conquistas, melhor sequência, patente já alcançada e itens desbloqueados permanecem.

### 3.4. A competição deve usar grupos comparáveis

As ligas devem evitar uma classificação global dominada por jogadores antigos. O ranking pode ser dividido por liga, período, modo e nível de experiência.

### 3.5. Cada tela deve explicar o motivo do progresso

Quando o jogador sobe de patente, desbloqueia um emblema ou recebe XP, a interface deve informar qual ação gerou o resultado.

## 4. Camadas de progressão

## 4.1. Domínio por habilidade

O projeto já possui `skill_state` com `mastery`, `rating`, `attempts`, `correctCount`, `avgTimeMs`, `streak` e indicadores de revisão.

Esse estado deve continuar alimentando:

- seleção adaptativa de exercícios;
- relatórios pessoais;
- progresso das trilhas;
- cálculo de patente;
- conquistas de domínio;
- recomendações de revisão.

O jogador pode ter bastante XP e ainda possuir pontos fracos. A interface deve mostrar essa diferença com clareza.

## 4.2. XP geral

O XP mede atividade e avanço. Ele não é uma nota escolar e não deve ser usado sozinho para declarar domínio.

Fontes sugeridas:

| Ação                            | XP sugerido | Observação                        |
| ------------------------------- | ----------: | --------------------------------- |
| Exercício correto               |           5 | Base simples                      |
| Exercício de revisão            |           7 | Incentiva recuperar pontos fracos |
| Desafio acima do nível atual    |           8 | Valorizar tentativa qualificada   |
| Conclusão de prática            |          20 | Recompensa a sessão               |
| Conclusão de trilha             |         100 | Marco de aprendizado              |
| Desafio do Dia                  |          30 | Hábito e comparação justa         |
| Melhora de recorde pessoal      |          25 | Comparação consigo mesmo          |
| Recuperação de habilidade fraca |          40 | Comprova evolução                 |

Os valores são iniciais. A implementação deve centralizar a tabela de regras para que o balanceamento não fique espalhado pelas actions.

## 4.3. Patente

A patente representa o estágio geral de desenvolvimento do jogador. Ela é permanente e pode ser recalculada quando o domínio muda.

Sugestão de progressão:

| Patente               | Regra inicial                  |
| --------------------- | ------------------------------ |
| Observador            | domínio geral a partir de 0,05 |
| Aprendiz Numérico     | domínio geral a partir de 0,15 |
| Calculista            | domínio geral a partir de 0,30 |
| Estrategista          | domínio geral a partir de 0,45 |
| Analista              | domínio geral a partir de 0,60 |
| Investigador          | domínio geral a partir de 0,72 |
| Mestre do Padrão      | domínio geral a partir de 0,82 |
| Pensador Quantitativo | domínio geral a partir de 0,90 |
| Sábio de Gauss        | domínio geral a partir de 0,96 |

O cálculo pode começar com a média de `mastery` das habilidades. Em uma etapa posterior, pode incluir cobertura de áreas, trilhas concluídas e desempenho em diferentes tipos de desafio.

A patente não deve cair por uma sessão ruim. Caso o domínio seja recalculado para baixo, a interface pode indicar uma área que precisa de revisão sem retirar a patente conquistada.

## 4.4. Liga

A liga é competitiva e temporária. A estrutura atual já possui `bronze`, `prata` e `ouro`.

A liga deve usar principalmente:

- Desafio do Dia;
- duelos;
- desempenho normalizado por dificuldade;
- consistência no período;
- tempo de resposta como critério secundário.

A liga não deve ser calculada somente por `totalPoints`. O ranking deve ter critérios de desempate estáveis, como pontuação, número de partidas válidas e tempo total.

Os rankings entre usuários precisam continuar respeitando RLS. A opção recomendada é uma view de leitura ou uma função `SECURITY DEFINER` que exponha somente dados públicos do ranking.

## 5. Conquistas e medalhas

## 5.1. Conquista

Uma conquista registra um marco que foi realizado uma vez. A tabela atual `achievement` já cobre o núcleo desse comportamento.

Categorias sugeridas:

| Categoria        | Exemplos                                                 |
| ---------------- | -------------------------------------------------------- |
| Primeiros passos | concluir nivelamento, primeira resposta, primeira trilha |
| Consistência     | dias jogados, sessões semanais, retorno após pausa       |
| Domínio          | dominar uma habilidade ou área                           |
| Estratégia       | usar revisão, estimativa ou quebra-cabeça com precisão   |
| Exploração       | experimentar os sete tipos de desafio                    |
| Competição       | vencer duelos ou alcançar uma liga                       |
| Recuperação      | melhorar uma habilidade fraca                            |
| Aplicação        | resolver desafios de mercadinho, escalas e proporções    |

## 5.2. Medalha

Medalha é o grau da conquista. A recomendação é usar três níveis:

- bronze: primeiro marco;
- prata: domínio intermediário;
- ouro: domínio elevado ou realização recorrente.

Os códigos devem ser explícitos:

```text
arithmetic_mastery_bronze
arithmetic_mastery_silver
arithmetic_mastery_gold
```

Isso simplifica consultas, desbloqueios e exibição de progresso.

## 5.3. Catálogo inicial de conquistas

| Código                | Nome               | Critério                                   |
| --------------------- | ------------------ | ------------------------------------------ |
| `first_step`          | Primeiro Passo     | concluir o nivelamento                     |
| `daily_thinker_7`     | Pensador Constante | jogar em sete dias                         |
| `mental_builder_100`  | Construtor Mental  | resolver 100 exercícios                    |
| `pattern_seeker`      | Caçador de Padrões | concluir 20 sequências                     |
| `fair_estimator`      | Estimador Preciso  | alcançar alta precisão em estimativas      |
| `weak_spot_recovered` | Ponto Virado       | melhorar uma habilidade marcada como fraca |
| `track_finisher`      | Caminho Concluído  | completar uma trilha                       |
| `duel_victory`        | Primeiro Duelo     | vencer uma partida                         |
| `area_master`         | Mestre da Área     | atingir domínio mínimo em uma área         |
| `gauss_legacy`        | Legado de Gauss    | dominar todas as áreas principais          |

Os critérios atuais em JSONB podem continuar sendo usados. Vale apenas adicionar campos de apresentação, como categoria, nível e ícone.

## 6. Emblemas, títulos e itens cosméticos

Conquistas e itens devem ser conceitos separados.

Uma conquista responde: “o que o jogador realizou?”.  
Um item responde: “o que o jogador pode exibir ou usar?”.

Uma conquista pode desbloquear um ou mais itens:

```json
{
	"achievementCode": "pattern_seeker",
	"unlocks": ["badge_pattern_eye", "title_pattern_hunter"]
}
```

Itens recomendados:

- avatar;
- moldura de avatar;
- emblema;
- título;
- fundo de perfil;
- ícone de recompensa;
- efeito visual de conclusão.

A primeira versão pode permitir um avatar, uma moldura, um título e até três emblemas fixados.

## 7. Avatares e identidade do jogador

O perfil deve mostrar uma combinação de itens escolhidos:

```text
avatar + moldura + patente + título + emblemas fixados
```

Sugestões de famílias:

- explorador de números;
- caçador de padrões;
- estrategista;
- estimador;
- cartógrafo de proporções;
- analista;
- mentor;
- referência jovem a Gauss.

A primeira coleção pode ter seis avatares, seis emblemas, seis molduras e seis títulos. A variedade inicial deve ser suficiente para testar o inventário sem criar um catálogo difícil de manter.

## 8. Recompensas e moeda interna

Uma moeda interna opcional pode ser chamada de **Faíscas**. Ela deve comprar somente itens cosméticos e recursos de apoio ao estudo.

Fontes possíveis:

- conclusão de trilha;
- Desafio do Dia;
- recuperação de habilidade fraca;
- sequência semanal;
- novo recorde pessoal;
- conquista rara.

Usos possíveis:

- avatares;
- molduras;
- emblemas;
- títulos;
- temas de perfil;
- proteção de streak;
- estatísticas avançadas.

A moeda deve possuir histórico de transações. O sistema não deve alterar um saldo sem registrar origem, valor e referência da operação.

## 9. Modelo de dados recomendado

## 9.1. Evolução de `achievement`

A tabela atual pode receber campos de catálogo:

```ts
category: text("category").default("progress").notNull(),
tier: text("tier"),
iconCode: text("icon_code"),
rarity: text("rarity").default("common").notNull(),
hidden: boolean("hidden").default(false).notNull(),
```

O campo `criteria` continua armazenando a regra de avaliação.

## 9.2. Catálogo de itens

```ts
export const cosmeticItem = pgTable("cosmetic_item", {
	code: text("code").primaryKey(),
	kind: text("kind").notNull(),
	name: text("name").notNull(),
	description: text("description"),
	svg: text("svg").notNull(),
	rarity: text("rarity").default("common").notNull(),
	unlockCriteria: jsonb("unlock_criteria")
		.$type<Record<string, unknown>>()
		.default(sql`'{}'::jsonb`)
		.notNull(),
	metadata: jsonb("metadata")
		.$type<Record<string, unknown>>()
		.default(sql`'{}'::jsonb`)
		.notNull(),
	enabled: boolean("enabled").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
```

`kind` pode usar os valores `avatar`, `badge`, `medal`, `frame`, `title`, `reward_icon` e `profile_background`.

## 9.3. Itens desbloqueados

```ts
export const userCosmeticItem = pgTable("user_cosmetic_item", {
	userId: text("user_id").notNull(),
	itemCode: text("item_code").notNull(),
	source: text("source").notNull(),
	metadata: jsonb("metadata")
		.$type<Record<string, unknown>>()
		.default(sql`'{}'::jsonb`)
		.notNull(),
	unlockedAt: timestamp("unlocked_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
```

A chave primária deve ser composta por `user_id` e `item_code`. A operação de desbloqueio deve ser idempotente.

## 9.4. Seleção no perfil

O `player_profile` pode guardar somente referências:

```text
selected_avatar_code
selected_frame_code
selected_badge_code
selected_title_code
```

Os SVGs ficam no catálogo. O perfil não deve duplicar o conteúdo visual.

## 9.5. Histórico de moeda

```ts
export const rewardTransaction = pgTable("reward_transaction", {
	id: uuid("id").defaultRandom().primaryKey(),
	userId: text("user_id").notNull(),
	amount: integer("amount").notNull(),
	reason: text("reason").notNull(),
	referenceId: text("reference_id"),
	createdAt: timestamp("created_at", { withTimezone: true })
		.defaultNow()
		.notNull(),
});
```

## 10. Regras de concessão

A concessão de XP, conquista e item deve ocorrer dentro da mesma transação que registra o resultado do exercício quando houver dependência direta.

Um fluxo de conclusão pode ser:

1. validar a resposta;
2. registrar a tentativa;
3. atualizar `skill_state`;
4. atualizar pontuação, XP e streak;
5. verificar conquistas elegíveis;
6. desbloquear itens ligados às conquistas;
7. registrar as transações de recompensa;
8. retornar o resumo para a interface.

O retorno pode conter:

```ts
{
  correct: true,
  points: 12,
  xpGained: 8,
  unlockedAchievements: ["weak_spot_recovered"],
  unlockedItems: ["badge_recovery_gold"],
  newRank: null,
  newPatent: "Estrategista"
}
```

## 11. Interface do perfil

O perfil deve apresentar quatro blocos principais:

### Identidade

- avatar;
- moldura;
- nome;
- patente;
- título;
- liga atual.

### Progresso

- XP atual;
- próxima patente;
- domínio geral;
- áreas mais fortes;
- pontos fracos recomendados.

### Coleção

- emblemas fixados;
- conquistas recentes;
- itens desbloqueados;
- itens ainda bloqueados com critério visível.

### Histórico pessoal

- melhor sequência;
- recordes pessoais;
- trilhas concluídas;
- tipos de desafio explorados.

O jogador deve conseguir entender o próximo passo sem abrir outra tela.

## 12. Ordem de implementação

### Fase 1 — Conquistas visuais

- adicionar `iconCode`, categoria e raridade às conquistas;
- cadastrar os primeiros SVGs;
- exibir a galeria de conquistas;
- mostrar estado bloqueado, disponível e conquistado;
- criar notificações no fim da sessão.

### Fase 2 — Inventário e perfil

- criar `cosmetic_item`;
- criar `user_cosmetic_item`;
- adicionar avatar, moldura, emblema e título selecionados;
- permitir equipar e remover itens;
- aplicar RLS ao inventário.

### Fase 3 — Patentes

- definir o cálculo inicial baseado em `skill_state.mastery`;
- mostrar patente no perfil;
- desbloquear emblemas por patente;
- adicionar teste para evitar regressão indevida.

### Fase 4 — Faíscas

- criar `reward_transaction`;
- conceder moeda por eventos definidos;
- criar loja somente cosmética;
- registrar compras de forma idempotente.

### Fase 5 — Social

- exibir identidade visual em rankings;
- incluir patente e emblemas nos duelos;
- permitir comparação de domínio em grupos;
- criar eventos sazonais com itens limitados.

## 13. Critérios de aceitação do MVP

- uma conquista pode apontar para um SVG do catálogo;
- o usuário consegue ver suas conquistas e seu estado;
- o usuário consegue escolher um avatar e um emblema;
- os SVGs não são duplicados em cada linha de perfil;
- um item só pode ser desbloqueado uma vez;
- a concessão é idempotente em caso de retry;
- SVGs passam por sanitização antes de serem disponibilizados;
- rankings continuam protegidos por RLS;
- uma falha em item cosmético não impede o registro do resultado matemático;
- o progresso de domínio continua independente do XP e da liga.
