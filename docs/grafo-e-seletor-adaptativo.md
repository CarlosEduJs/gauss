# Gauss — Especificação do Grafo de Habilidades e Seletor Adaptativo

**Versão:** 0.1

## 1. Objetivo

Definir a arquitetura do **grafo de habilidades**, do **modelo do jogador** e do **seletor adaptativo** do Gauss, conectando os 41 geradores já implementados (`GER-ARI`, `GER-FRA`, `GER-DEC`, `GER-POR`, `GER-RAZ`, `GER-PRO`, `GER-CMP`, `GER-RAC`, `GER-EST`, `GER-PEN`) ao ciclo de progressão do jogador.

Este documento materializa as regras definidas em:

- `README.md` (mistura 70/20/10, sistema tipo Elo, nivelamento inicial de ~10 questões, semente determinística para Desafio do Dia e Duelo);
- `docs/habilidades.md` (28 habilidades em 5 áreas);
- `docs/pre-requisitos-e-relacoes.md` (grafo não-linear de pré-requisitos, relações entre habilidades e ausência de bloqueios artificiais).

---

## 2. Grafo de Habilidades

O grafo é representado por um conjunto de **28 nós** (um por `skill_id` canônico) e dois tipos de arestas:

- **Aresta direcionada `prerequisite` (`A -> B`):** indica que `A` é pré-requisito de `B`.
- **Aresta não-direcionada `related` (`A <-> B`):** indica que `A` e `B` compartilham estratégias ou conceitos.

### 2.1. Nós e mapeamento para geradores

| Área                        | `skill_id`                         | Geradores associados                        |
| --------------------------- | ---------------------------------- | ------------------------------------------- |
| Aritmética mental           | `ari.adicao`                       | `GER-ARI-001`                               |
| Aritmética mental           | `ari.subtracao`                    | `GER-ARI-002`                               |
| Aritmética mental           | `ari.multiplicacao`                | `GER-ARI-003`                               |
| Aritmética mental           | `ari.divisao`                      | `GER-ARI-004`                               |
| Aritmética mental           | `ari.decomposicao`                 | `GER-ARI-005`                               |
| Aritmética mental           | `ari.compensacao`                  | `GER-ARI-006`                               |
| Aritmética mental           | `ari.operacoes-combinadas`         | `GER-ARI-007`                               |
| Relações numéricas          | `rel.fracoes`                      | `GER-FRA-001`, `GER-FRA-002`, `GER-FRA-003` |
| Relações numéricas          | `rel.decimais`                     | `GER-DEC-001`..`GER-DEC-005`                |
| Relações numéricas          | `rel.porcentagens`                 | `GER-POR-001`..`GER-POR-004`                |
| Relações numéricas          | `rel.razoes`                       | `GER-RAZ-001`, `GER-RAZ-002`                |
| Relações numéricas          | `rel.proporcoes`                   | `GER-PRO-001`, `GER-PRO-002`                |
| Relações numéricas          | `rel.comparacao-de-grandezas`      | `GER-CMP-001`..`GER-CMP-003`                |
| Raciocínio matemático       | `rac.sequencias-numericas`         | `GER-RAC-001`                               |
| Raciocínio matemático       | `rac.regularidades`                | `GER-RAC-002`                               |
| Raciocínio matemático       | `rac.termos-desconhecidos`         | `GER-RAC-003`                               |
| Raciocínio matemático       | `rac.igualdades-e-desigualdades`   | `GER-RAC-004`                               |
| Raciocínio matemático       | `rac.relacoes-entre-operacoes`     | `GER-RAC-005`                               |
| Probabilidade e estatística | `est.probabilidade-basica`         | `GER-EST-001`                               |
| Probabilidade e estatística | `est.frequencia`                   | `GER-EST-002`                               |
| Probabilidade e estatística | `est.media`                        | `GER-EST-003`                               |
| Probabilidade e estatística | `est.comparacao-de-probabilidades` | `GER-EST-004`                               |
| Probabilidade e estatística | `est.estimativas`                  | `GER-EST-005`                               |
| Pensamento quantitativo     | `pen.comparacao-de-valores`        | `GER-PEN-001`                               |
| Pensamento quantitativo     | `pen.preco-por-unidade`            | `GER-PEN-002`                               |
| Pensamento quantitativo     | `pen.variacao-percentual`          | `GER-PEN-003`                               |
| Pensamento quantitativo     | `pen.escalas`                      | `GER-PEN-004`                               |
| Pensamento quantitativo     | `pen.estimativas-quantitativas`    | `GER-PEN-005`                               |

### 2.2. Arestas de pré-requisito

Seguindo diretamente `docs/pre-requisitos-e-relacoes.md`:

| Habilidade (`skill_id`)            | Pré-requisitos (`skill_id[]`)                                         |
| ---------------------------------- | --------------------------------------------------------------------- |
| `ari.adicao`                       | `[]` (raiz)                                                           |
| `ari.subtracao`                    | `[]` (raiz)                                                           |
| `ari.multiplicacao`                | `["ari.adicao"]`                                                      |
| `ari.divisao`                      | `["ari.multiplicacao"]`                                               |
| `ari.decomposicao`                 | `["ari.adicao"]`                                                      |
| `ari.compensacao`                  | `["ari.adicao", "ari.subtracao"]`                                     |
| `ari.operacoes-combinadas`         | `["ari.adicao", "ari.subtracao", "ari.multiplicacao", "ari.divisao"]` |
| `rel.fracoes`                      | `["ari.divisao"]`                                                     |
| `rel.decimais`                     | `["ari.adicao", "ari.subtracao"]`                                     |
| `rel.porcentagens`                 | `["ari.multiplicacao", "ari.divisao"]`                                |
| `rel.razoes`                       | `["ari.multiplicacao", "ari.divisao"]`                                |
| `rel.proporcoes`                   | `["rel.razoes"]`                                                      |
| `rel.comparacao-de-grandezas`      | `[]` (fundamentos: ordem e magnitude)                                 |
| `rac.sequencias-numericas`         | `["ari.adicao", "ari.subtracao"]`                                     |
| `rac.regularidades`                | `[]` (reconhecimento de padrões)                                      |
| `rac.termos-desconhecidos`         | `["ari.adicao", "ari.subtracao"]`                                     |
| `rac.igualdades-e-desigualdades`   | `[]` (ordem e magnitude)                                              |
| `rac.relacoes-entre-operacoes`     | `["ari.adicao", "ari.subtracao", "ari.multiplicacao", "ari.divisao"]` |
| `est.probabilidade-basica`         | `["ari.divisao"]`                                                     |
| `est.frequencia`                   | `[]` (contagem e comparação)                                          |
| `est.media`                        | `["ari.adicao", "ari.divisao"]`                                       |
| `est.comparacao-de-probabilidades` | `["est.probabilidade-basica"]`                                        |
| `est.estimativas`                  | `[]` (ordem e magnitude)                                              |
| `pen.comparacao-de-valores`        | `[]` (ordem e magnitude)                                              |
| `pen.preco-por-unidade`            | `["ari.divisao"]`                                                     |
| `pen.variacao-percentual`          | `["rel.porcentagens"]`                                                |
| `pen.escalas`                      | `["ari.multiplicacao", "ari.divisao"]`                                |
| `pen.estimativas-quantitativas`    | `[]` (ordem e magnitude)                                              |

### 2.3. Política de desbloqueio suave (sem bloqueios artificiais)

Conforme a regra **3. Ausência de bloqueios artificiais** e **7. Dificuldade contextual** de `docs/pre-requisitos-e-relacoes.md`:

- Uma habilidade está **plenamente liberada** (todos os níveis `inicial` a `superior`) quando todos os seus pré-requisitos possuem `mastery >= 0,55`.
- Mesmo antes do domínio completo dos pré-requisitos, o seletor pode oferecer o nível **`inicial`** (e `basico` se `mastery` médio dos pré-requisitos `>= 0,35`), evitando travamentos artificiais.
- No modo **Trilhas**, a progressão pode exibir explicitamente os pré-requisitos recomendados, mas o **Treino adaptativo** respeita o desbloqueio suave.

---

## 3. Modelo do Jogador

Cada jogador mantém um estado por habilidade (`SkillState`) e um histórico recente de chaves de estrutura (`recentKeys`, janela padrão de 20 exercícios).

### 3.1. Estado por habilidade (`SkillState`)

| Campo                 | Tipo                   | Inicial                    | Descrição                                                                  |
| --------------------- | ---------------------- | -------------------------- | -------------------------------------------------------------------------- |
| `skill_id`            | `SkillId`              | —                          | Identificador da habilidade.                                               |
| `rating`              | número (`1.0` a `5.0`) | `1.5` (ou via nivelamento) | Estimativa contínua de domínio alinhada à escala 1–5 de dificuldade.       |
| `mastery`             | número (`0.0` a `1.0`) | `0.15`                     | Domínio normalizado: `(rating - 1) / 4`.                                   |
| `attempts`            | inteiro                | `0`                        | Total de exercícios respondidos nessa habilidade.                          |
| `correct_count`       | inteiro                | `0`                        | Total de acertos.                                                          |
| `streak`              | inteiro                | `0`                        | Sequência atual de acertos sem erro.                                       |
| `avg_time_ms`         | número                 | `0`                        | Média móvel exponencial do tempo de resposta.                              |
| `review_interval`     | inteiro                | `1`                        | Intervalo (em rodadas ou dias) até a próxima revisão espaçada.             |
| `rounds_until_review` | inteiro                | `0`                        | Contador regressivo de rodadas até entrar na fila de revisão.              |
| `weak_spot`           | booleano               | `false`                    | Marcada como ponto fraco quando há erros recentes ou lentidão persistente. |

### 3.2. Modelo tipo Elo e atualização pós-resposta

A dificuldade efetiva do exercício é o campo `exercise.difficulty.score` (escala `1` a `5`, podendo ser refinada com dados reais na recalibração).

1. **Probabilidade esperada de acerto:**

```
expected_p = 1 / (1 + 10 ^ ((difficulty_score - rating) / 1.5))
```

Com `rating == difficulty_score`, `expected_p = 0,50`. Para mirar **~80% de acerto** no treino regular (`README.md`), o seletor busca exercícios com `difficulty_score ≈ rating - 0,90`.

2. **Fator de desempenho temporal (`time_factor`):**

Cada nível nominal possui um tempo esperado de referência (`expected_time_ms`):

| Nível           | `expected_time_ms` |
| --------------- | ------------------ |
| `inicial`       | `12.000`           |
| `basico`        | `16.000`           |
| `intermediario` | `22.000`           |
| `avancado`      | `30.000`           |
| `superior`      | `40.000`           |

- Acerto rápido (`time_ms <= expected_time_ms`): `performance = 1.0`.
- Acerto lento (`time_ms > expected_time_ms`): `performance = clamp(1.0 - 0.35 * ((time_ms - expected_time_ms) / expected_time_ms), 0.65, 1.0)`.
- Erro: `performance = 0.0`.

3. **Atualização do `rating`:**

```
K = attempts < 10 ? 0.45 : 0.25
rating_novo = clamp(rating + K * (performance - expected_p), 1.0, 5.0)
```

4. **Atualização da repetição espaçada:**

- Se **erro** (`performance === 0`):
  - `streak = 0`
  - `review_interval = 1`
  - `rounds_until_review = 2` (volta logo como reforço)
  - `weak_spot = true`
- Se **acerto lento** (`0 < performance < 0.85`):
  - `streak += 1`
  - `review_interval = max(1, review_interval)`
  - `rounds_until_review = 3`
  - `weak_spot = true`
- Se **acerto consistente** (`performance >= 0.85`):
  - `streak += 1`
  - `review_interval = min(32, review_interval * 2)`
  - `rounds_until_review = review_interval`
  - `weak_spot = false` (quando `streak >= 2`)

5. **Propagação suave para habilidades relacionadas:**

Ao atualizar `A`, habilidades `B` ligadas por aresta `related` e ainda não iniciadas (`attempts === 0`) podem receber um ajuste prévio pequeno (`±0,05` limitado a `[1.0, 2.5]`), sem nunca marcar `B` como dominada (`docs/pre-requisitos-e-relacoes.md`, Seção 7).

---

## 4. Nivelamento Inicial (Placement)

No primeiro acesso (`attempts_totais === 0`), o jogador passa por uma sequência de **10 exercícios** variados (2 por área), começando no nível `basico`:

- Acerto rápido sobe o nível da próxima questão daquela área (`+1` nível);
- Erro desce (`-1` nível);
- Ao final das 10 questões, o `rating` inicial de cada habilidade da área é inicializado a partir do desempenho observado na área (entre `1.2` e `3.5`).

---

## 5. Seletor Adaptativo

### 5.1. Mistura 70 / 20 / 10 (Modo Treino)

A cada rodada no modo **Treino**, o seletor decrementa `rounds_until_review` das habilidades praticadas e escolhe o próximo exercício em uma das três faixas:

1. **Revisão espaçada (20% — ou prioritária se houver `rounds_until_review <= 0` com `weak_spot`):**
   - Seleciona a habilidade com menor `rounds_until_review` (desempate: `weak_spot = true`, menor `mastery`, determinístico pela semente).
   - Escolhe nível compatível com `rating - 0.5` para consolidar confiança e estratégia.
2. **Desafio acima do nível (10%):**
   - Seleciona uma habilidade já iniciada com `rating >= 2.0` e escolhe um nível acima do seu nível atual, **ou** apresenta uma habilidade nova cujos pré-requisitos atingiram `mastery >= 0.55`.
3. **Nível atual visando ~80% de acerto (70%):**
   - Entre as habilidades desbloqueadas (dando preferência às com `attempts > 0` e menor cobertura recente), escolhe o nível nominal cujo `score` esperado está mais próximo de `clamp(rating - 0.7, 1, 5)`.

### 5.2. Seleção do gerador dentro da habilidade

Quando uma habilidade possui múltiplos geradores (ex.: `rel.porcentagens` tem `GER-POR-001`..`004`), o seletor escolhe o gerador de forma determinística (usando o PRNG da rodada) evitando repetir o mesmo `generator_id` da rodada imediatamente anterior quando houver alternativa.

### 5.3. Modos determinísticos compartilhados (`Desafio do dia` e `Duelo`)

Nos modos competitivos onde todos os jogadores precisam receber **exatamente a mesma sequência**:

- A seleção **não** consulta o `PlayerModel` individual;
- A sequência de `(generator_id, level)` para `sequenceIndex = 0, 1, 2, ...` é derivada exclusivamente de `(seed_base, mode, sequenceIndex)` usando o mesmo PRNG determinístico.

---

## 6. Contrato de Interfaces

```ts
export interface SkillState {
	skillId: SkillId;
	rating: number; // 1.0 a 5.0
	mastery: number; // 0.0 a 1.0
	attempts: number;
	correctCount: number;
	streak: number;
	avgTimeMs: number;
	reviewInterval: number;
	roundsUntilReview: number;
	weakSpot: boolean;
}

export interface PlayerModel {
	playerId: string;
	skills: Record<SkillId, SkillState>;
	recentKeys: string[]; // janela padrão de 20
	totalRounds: number;
}

export type SelectionBucket = "atual" | "revisao" | "desafio";

export interface SelectionDecision {
	bucket: SelectionBucket;
	skillId: SkillId;
	generatorId: GeneratorId;
	level: Level;
	exercise: ExerciseInstance;
}

export interface EvaluationInput {
	exercise: ExerciseInstance;
	answer: AnswerValue;
	timeMs: number;
}

export interface EvaluationResult {
	correct: boolean;
	performance: number; // 0.0 a 1.0
	previousRating: number;
	newRating: number;
	points: number;
	showExplanation: boolean;
}
```

---

## 7. Próxima etapa

Implementar este módulo em `packages/generators` (ou `@gauss/engine`), contendo:

1. `graph.ts`: definição estática do grafo de 28 habilidades, pré-requisitos, relações e verificação de desbloqueio suave;
2. `player-model.ts`: inicialização, atualização Elo + repetição espaçada + propagação suave;
3. `selector.ts`: seleção 70/20/10, nivelamento de 10 questões e gerador de sequência fixa para `Desafio do dia` e `Duelo`;
4. Testes determinísticos cobrindo desbloqueio, convergência Elo, fila de revisão, mistura 70/20/10 e reprodutibilidade.
