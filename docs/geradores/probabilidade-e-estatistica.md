# Gauss — Especificação dos Geradores de Probabilidade e Estatística

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da área de **Probabilidade e estatística**, cobrindo suas cinco habilidades canônicas: **Probabilidade básica**, **Frequência**, **Média**, **Comparação de probabilidades** e **Estimativas**.

O propósito dessa área é desenvolver o raciocínio sobre possibilidades, ocorrências, medidas centrais e aproximações numéricas, estimulando:

- cálculo da probabilidade de eventos simples pela razão `casos favoráveis / casos possíveis`;
- leitura e interpretação de frequências absolutas e relativas em conjuntos de ocorrências;
- cálculo da média aritmética e determinação de um valor ausente para atingir uma média desejada;
- comparação de chances usando valores relativos (e não apenas a quantidade absoluta de casos favoráveis);
- uso de arredondamento e ordem de grandeza para produzir boas estimativas.

Os exercícios devem priorizar a compreensão de valores relativos, equilíbrio de médias e plausibilidade de resultados, em vez de contas longas ou mecânicas.

> **Escopo desta versão:** os geradores aqui especificados produzem exercícios com `challenge_type = "conta_direta"`, utilizando eventos equiprováveis finitos, frequências inteiras não negativas, médias com representação decimal finita (máximo 2 casas) e estimativas com alternativa arredondada única e inequívoca. Probabilidade condicional, eventos compostos independentes/dependentes, mediana, desvio padrão e gráficos visuais pertencem a especificações próprias.

---

## 2. Convenções e identificadores

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                   | skill_id                           |
| ----------- | ---------------------------- | ---------------------------------- |
| GER-EST-001 | Probabilidade básica         | `est.probabilidade-basica`         |
| GER-EST-002 | Frequência                   | `est.frequencia`                   |
| GER-EST-003 | Média                        | `est.media`                        |
| GER-EST-004 | Comparação de probabilidades | `est.comparacao-de-probabilidades` |
| GER-EST-005 | Estimativas                  | `est.estimativas`                  |

O `skill_id` segue o padrão `est.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                                                                  |
| --------------- | ------ | ---------------------------------------------------------------------------------------------------------------------- |
| `inicial`       | 1      | Espaços amostrais pequenos, frequências diretas, médias inteiras de 3 valores e estimativas simples de soma/subtração. |
| `basico`        | 2      | Simplificação simples de probabilidades, frequência relativa múltipla de 5/10%, médias inteiras de 4 valores.          |
| `intermediario` | 3      | Espaços amostrais compostos, termo ausente na média, comparação de chances com totais diferentes.                      |
| `avancado`      | 4      | Probabilidades com simplificação maior, médias com `.5` ou `.25`, estimativas de multiplicação e divisão.              |
| `superior`      | 5      | Comparações muito próximas de probabilidades, termo ausente com médias decimais, estimativas de expressões combinadas. |

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):** `conta_direta`.

**Tipos de resposta:**

| answer_type         | Uso nesta especificação                                                         |
| ------------------- | ------------------------------------------------------------------------------- |
| `fraction`          | Probabilidades em `GER-EST-001` (`forma_esperada = "irredutivel"`).             |
| `integer`           | Frequências absolutas em `GER-EST-002` e melhor estimativa em `GER-EST-005`.    |
| `percentage`        | Frequências relativas em `GER-EST-002`.                                         |
| `decimal`           | Médias e termos ausentes em `GER-EST-003` (aceita inteiros e decimais finitos). |
| `comparison_symbol` | Relação `<`, `>` ou `=` entre duas probabilidades em `GER-EST-004`.             |

Todos os tipos já pertencem ao contrato compartilhado dos geradores.

### 2.4. Fronteiras entre geradores

- **Probabilidade básica (`GER-EST-001`):** foco em calcular a chance de um evento em um único experimento aleatório (urna, dado, sorteio numérico).
- **Frequência (`GER-EST-002`):** foco em contagens observadas em uma amostra/tabela (frequência absoluta faltante ou frequência relativa em `%`).
- **Média (`GER-EST-003`):** foco em média aritmética (`soma ÷ quantidade`) ou valor faltante para alcançar uma média.
- **Comparação de probabilidades (`GER-EST-004`):** foco em comparar as chances de dois experimentos com espaços amostrais distintos usando `<`, `>` ou `=`.
- **Estimativas (`GER-EST-005`):** foco em escolher a melhor aproximação arredondada de uma operação ou média, sem exigir cálculo exato.

---

## 3. Estrutura geral dos geradores

Todos os geradores seguem a mesma estrutura e produzem instâncias compatíveis com o contrato de saída da seção 8, com retentativas determinísticas até `max_attempts` (padrão 100).

---

## 4. Geradores

## 4.1. GER-EST-001 — Probabilidade básica

**Habilidade:** Probabilidade básica (`est.probabilidade-basica`).

**Objetivo:** desenvolver a compreensão da probabilidade como a razão `casos favoráveis / casos possíveis`, expressa como fração irredutível.

### Parâmetros de geração

| Parâmetro        | Tipo    | Descrição                                    |
| ---------------- | ------- | -------------------------------------------- |
| `contexto`       | enum    | `urna` ou `sorteio_numerico`.                |
| `favoraveis`     | inteiro | Quantidade de casos favoráveis (`>= 1`).     |
| `possiveis`      | inteiro | Total de casos possíveis (`> favoraveis`).   |
| `numerador`      | inteiro | Numerador da fração irredutível.             |
| `denominador`    | inteiro | Denominador da fração irredutível.           |
| `forma_esperada` | enum    | Sempre `"irredutivel"`.                      |
| `max_possiveis`  | inteiro | Limite superior de casos possíveis no nível. |

### Faixas por nível

| Nível           | contextos                  | casos possíveis | simplificação                     |
| --------------- | -------------------------- | --------------- | --------------------------------- |
| `inicial`       | `urna`                     | `4–10`          | opcional (inclui já irredutíveis) |
| `basico`        | `urna`, `sorteio_numerico` | `6–20`          | opcional                          |
| `intermediario` | `urna`, `sorteio_numerico` | `10–40`         | obrigatória (`mdc >= 2`)          |
| `avancado`      | `urna`, `sorteio_numerico` | `12–80`         | obrigatória (`mdc >= 2`)          |
| `superior`      | `urna`, `sorteio_numerico` | `20–150`        | obrigatória (`mdc >= 3`)          |

Observações:

- Nunca gerar probabilidade `0` (`favoraveis = 0`) nem `1` (`favoraveis = possiveis`).
- A resposta deve ser a fração irredutível `"numerador/denominador"`.

### Distratores

- Não simplificar (`favoraveis/possiveis` quando `mdc > 1`).
- Usar a razão parte-parte (`favoraveis / (possiveis - favoraveis)`).
- Usar a probabilidade complementar (`(possiveis - favoraveis) / possiveis`).
- Inverter numerador e denominador ou variar `±1` no numerador/denominador.

### Explicação (template)

> Há `{favoraveis}` casos favoráveis em um total de `{possiveis}` casos possíveis, formando a fração `{favoraveis}/{possiveis}`.{texto_simplificacao}

### Exemplos por nível

- **Inicial:** uma urna tem `3` bolas azuis em `8` bolas ao todo → `3/8`.
- **Básico:** sorteando um número de `1` a `12`, qual a chance de ser múltiplo de `3`? (`4/12`) → `1/3`.
- **Intermediário:** `12` bolas verdes em `30` bolas → `2/5`.
- **Avançado:** `18` casos favoráveis em `45` possíveis → `2/5`.
- **Superior:** `36` casos favoráveis em `120` possíveis → `3/10`.

---

## 4.2. GER-EST-002 — Frequência

**Habilidade:** Frequência (`est.frequencia`).

**Objetivo:** desenvolver a capacidade de interpretar distribuições de ocorrências, encontrar uma frequência absoluta ausente ou calcular a frequência relativa percentual.

### Parâmetros de geração

| Parâmetro     | Tipo    | Descrição                                                 |
| ------------- | ------- | --------------------------------------------------------- |
| `tipo`        | enum    | `frequencia_absoluta` ou `frequencia_relativa`.           |
| `contagens`   | lista   | Lista de 3 ou 4 frequências absolutas positivas.          |
| `indice_alvo` | inteiro | Índice da categoria perguntada.                           |
| `total`       | inteiro | Soma de todas as contagens.                               |
| `resultado`   | número  | Frequência absoluta (inteiro) ou relativa (`percentage`). |
| `max_total`   | inteiro | Limite superior do total de observações no nível.         |

### Faixas por nível

| Nível           | tipos                                        | qtd. categorias | total                                          | casas da porcentagem |
| --------------- | -------------------------------------------- | --------------- | ---------------------------------------------- | -------------------- |
| `inicial`       | `frequencia_absoluta`                        | `3`             | `10–30`                                        | —                    |
| `basico`        | `frequencia_absoluta`, `frequencia_relativa` | `3–4`           | `20, 25, 40, 50, 100` (rel.) ou `15–50` (abs.) | `0` (múltiplos de 5) |
| `intermediario` | `frequencia_absoluta`, `frequencia_relativa` | `4`             | `20–100`                                       | `0`                  |
| `avancado`      | `frequencia_absoluta`, `frequencia_relativa` | `4`             | `40–200`                                       | `0–1`                |
| `superior`      | `frequencia_absoluta`, `frequencia_relativa` | `4`             | `80–500`                                       | `0–2`                |

### Distratores

- Em `frequencia_absoluta`: responder `total`, a soma das outras categorias, ou `resultado ± 1..3`.
- Em `frequencia_relativa`: responder a própria contagem absoluta, o complemento `100 − resultado`, ou deslocar a vírgula por fator de 10.

### Explicação (template)

- `frequencia_absoluta`: `O total de registros é {total} e a soma das demais categorias é {soma_outras}. Logo, a categoria procurada tem {total} − {soma_outras} = {resultado} ocorrências.`
- `frequencia_relativa`: `A categoria teve {contagem} ocorrências de um total de {total}: {contagem} ÷ {total} × 100 = {resultado}%.`

### Exemplos por nível

- **Inicial:** em `20` votos (`7` na opção A, `8` na B e o restante na C), quantos votaram na C? → `5`.
- **Básico:** em `50` lançamentos, um resultado apareceu `15` vezes. Qual a frequência relativa? → `30%`.
- **Intermediário:** `18` ocorrências em `75` → `24%`.
- **Avançado:** `25` ocorrências em `200` → `12,5%`.
- **Superior:** `27` ocorrências em `400` → `6,75%`.

---

## 4.3. GER-EST-003 — Média

**Habilidade:** Média (`est.media`).

**Objetivo:** desenvolver a compreensão da média aritmética como ponto de equilíbrio de um conjunto de dados, calculando a média ou o termo faltante para atingir uma média dada.

### Parâmetros de geração

| Parâmetro    | Tipo    | Descrição                                                        |
| ------------ | ------- | ---------------------------------------------------------------- |
| `tipo`       | enum    | `media_direta` ou `termo_ausente`.                               |
| `valores`    | lista   | Conjunto completo dos `N` valores inteiros positivos.            |
| `quantidade` | inteiro | Quantidade `N` de valores (`3` a `6`).                           |
| `soma`       | inteiro | Soma dos `N` valores.                                            |
| `media`      | decimal | Média aritmética exata (`soma ÷ N`).                             |
| `resultado`  | decimal | Média (em `media_direta`) ou valor ausente (em `termo_ausente`). |
| `max_valor`  | inteiro | Limite superior de cada valor individual no nível.               |

### Faixas por nível

| Nível           | tipos                           | quantidade `N` | valores  | casas decimais da média    |
| --------------- | ------------------------------- | -------------- | -------- | -------------------------- |
| `inicial`       | `media_direta`                  | `3`            | `2–20`   | `0` (inteira)              |
| `basico`        | `media_direta`, `termo_ausente` | `3–4`          | `4–40`   | `0` (inteira)              |
| `intermediario` | `media_direta`, `termo_ausente` | `4–5`          | `5–80`   | `0` (inteira)              |
| `avancado`      | `media_direta`, `termo_ausente` | `4–5`          | `10–150` | `0–1` (`.5`, `.2` etc.)    |
| `superior`      | `media_direta`, `termo_ausente` | `4–6`          | `15–300` | `0–2` (`.25`, `.75`, `.5`) |

Observações:

- A média é sempre exata (sem dízimas periódicas), garantida escolhendo `N` e ajustando o último elemento para que `soma` produza divisão exata com até `max_casas` decimais.
- Os valores não podem ser todos iguais.

### Distratores

- Em `media_direta`: responder a `soma`, dividir por `N − 1` ou `N + 1`, ou variar `±1` / `±2`.
- Em `termo_ausente`: responder a própria `media`, a soma parcial, ou esquecer de multiplicar a média por `N` antes de subtrair.

### Explicação (template)

- `media_direta`: `A soma dos {quantidade} valores é {soma}. Dividindo por {quantidade}: {soma} ÷ {quantidade} = {media}.`
- `termo_ausente`: `Para que a média de {quantidade} valores seja {media}, a soma total precisa ser {quantidade} × {media} = {soma}. Como os demais somam {soma_parcial}, o valor que falta é {soma} − {soma_parcial} = {resultado}.`

### Exemplos por nível

- **Inicial:** média de `6, 8, 13` → `9`.
- **Básico:** três valores têm média `15`; dois deles são `12` e `14`. Qual é o terceiro? → `19`.
- **Intermediário:** média de `14, 18, 22, 26` → `20`.
- **Avançado:** média de `12, 15, 19, 20` → `16,5`.
- **Superior:** média de `24, 31, 35, 39` → `32,25`.

---

## 4.4. GER-EST-004 — Comparação de probabilidades

**Habilidade:** Comparação de probabilidades (`est.comparacao-de-probabilidades`).

**Objetivo:** desenvolver a capacidade de comparar a chance de ocorrência de eventos em experimentos com totais diferentes usando `<`, `>` ou `=`.

### Parâmetros de geração

| Parâmetro       | Tipo    | Descrição                                     |
| --------------- | ------- | --------------------------------------------- |
| `fav_a`         | inteiro | Casos favoráveis do experimento A.            |
| `pos_a`         | inteiro | Casos possíveis do experimento A.             |
| `fav_b`         | inteiro | Casos favoráveis do experimento B.            |
| `pos_b`         | inteiro | Casos possíveis do experimento B.             |
| `relacao`       | enum    | `"<"`, `">"` ou `"="`.                        |
| `max_possiveis` | inteiro | Limite superior dos casos possíveis no nível. |

### Faixas por nível

| Nível           | casos possíveis | probabilidade de `=` | diferença máx. |
| --------------- | --------------- | -------------------- | -------------- |
| `inicial`       | `4–12`          | `~25%`               | livre          |
| `basico`        | `5–20`          | `~25%`               | livre          |
| `intermediario` | `6–35`          | `~30%`               | `0,25`         |
| `avancado`      | `8–60`          | `~30%`               | `0,15`         |
| `superior`      | `10–100`        | `~30%`               | `0,08`         |

Observações:

- Os dois experimentos devem ter `pos_a !== pos_b` para exigir comparação relativa (e não apenas comparar numeradores com mesmo denominador).
- Comparação decidida por produtos cruzados exatos (`fav_a × pos_b` vs `fav_b × pos_a`).

### Distratores

- Os outros dois símbolos de `["<", ">", "="]`.

### Explicação (template)

> A chance de A é `{fav_a}/{pos_a}` e a de B é `{fav_b}/{pos_b}`. Comparando por produtos cruzados (`{fav_a} × {pos_b} = {prod_a}` e `{fav_b} × {pos_a} = {prod_b}`), temos `{fav_a}/{pos_a} {relacao} {fav_b}/{pos_b}`.

---

## 4.5. GER-EST-005 — Estimativas

**Habilidade:** Estimativas (`est.estimativas`).

**Objetivo:** desenvolver a capacidade de aproximar resultados de operações numéricas por arredondamento e ordem de grandeza, identificando a melhor estimativa entre quatro opções redondas.

### Parâmetros de geração

| Parâmetro      | Tipo    | Descrição                                          |
| -------------- | ------- | -------------------------------------------------- |
| `operacao`     | enum    | `soma`, `subtracao`, `multiplicacao` ou `divisao`. |
| `a`            | inteiro | Primeiro operando.                                 |
| `b`            | inteiro | Segundo operando.                                  |
| `valor_exato`  | número  | Resultado exato da operação.                       |
| `estimativa`   | inteiro | Opção mais próxima do resultado exato.             |
| `opcoes`       | lista   | Quatro valores redondos distintos.                 |
| `max_operando` | inteiro | Limite superior dos operandos no nível.            |

### Faixas por nível

| Nível           | operações                            | operandos  | escala de arredondamento                     |
| --------------- | ------------------------------------ | ---------- | -------------------------------------------- |
| `inicial`       | `soma`, `subtracao`                  | `18–98`    | dezenas (`10`)                               |
| `basico`        | `soma`, `subtracao`, `multiplicacao` | `12–290`   | dezenas ou centenas (`10`, `50`, `100`)      |
| `intermediario` | `soma`, `multiplicacao`, `divisao`   | `18–980`   | centenas (`100`)                             |
| `avancado`      | `multiplicacao`, `divisao`           | `24–2.900` | centenas ou milhares (`100`, `500`, `1.000`) |
| `superior`      | `multiplicacao`, `divisao`           | `45–9.800` | milhares (`500`, `1.000`)                    |

Observações:

- A distância do `valor_exato` para `estimativa` deve ser **estritamente menor que metade** da distância para qualquer um dos três distratores, garantindo uma única melhor estimativa inequívoca.
- `answer_type` é `"integer"`.

### Distratores

- Três valores redondos afastados (ex.: erro de ordem de grandeza `× 10` ou `÷ 10`, ou deslocamento de `± 2..5` passos da escala de arredondamento).

### Explicação (template)

> Arredondando os valores para facilitar o cálculo mental (`{aproximacao}`), obtemos `{estimativa}` como a melhor estimativa (o valor exato é próximo de `{valor_exato_aprox}`).

---

## 5. Dificuldade, Semente, Validação e Contrato de saída

Seguem exatamente as mesmas 7 dimensões de dificuldade (`0,20`, `0,20`, `0,15`, `0,15`, `0,10`, `0,10`, `0,10`), o mesmo contrato determinístico de semente (`hash32(seed_base, generator_id, sequence_index)` + PRNG determinístico) e o mesmo contrato de saída JSON (`ExerciseInstance`) dos demais geradores.
