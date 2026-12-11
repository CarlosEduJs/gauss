# Gauss — Especificação dos Geradores de Aritmética Mental

**Versão:** 2.0

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da área de Aritmética Mental.

O propósito dessa área é desenvolver a capacidade de realizar operações numéricas mentalmente, estimulando diferentes estratégias de cálculo, manipulação de números e flexibilidade de raciocínio.

Os exercícios devem priorizar a compreensão das relações numéricas, não apenas a aplicação mecânica de operações.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem apenas exercícios do tipo **conta direta**. Outros formatos previstos no README (conta reversa, verdadeiro ou falso, estimativa, quebra-cabeça, sequência e mercadinho) serão tratados em especificações próprias, reaproveitando o mesmo contrato de saída.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade            | skill_id                   |
| ----------- | --------------------- | -------------------------- |
| GER-ARI-001 | Adição                | `ari.adicao`               |
| GER-ARI-002 | Subtração             | `ari.subtracao`            |
| GER-ARI-003 | Multiplicação         | `ari.multiplicacao`        |
| GER-ARI-004 | Divisão               | `ari.divisao`              |
| GER-ARI-005 | Decomposição numérica | `ari.decomposicao`         |
| GER-ARI-006 | Compensação           | `ari.compensacao`          |
| GER-ARI-007 | Operações combinadas  | `ari.operacoes-combinadas` |

Os `skill_id` seguem o padrão `ari.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços. A lista canônica de habilidades está em `docs/habilidades.md`.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                      |
| --------------- | ------ | ---------------------------------------------------------- |
| `inicial`       | 1      | Introdução da habilidade com estrutura simples.            |
| `basico`        | 2      | Prática com uma dificuldade adicional controlada.          |
| `intermediario` | 3      | Combinação de estruturas e oportunidades de decomposição.  |
| `avancado`      | 4      | Valores maiores, compensações e escolha de estratégia.     |
| `superior`      | 5      | Múltiplas etapas, estruturas não triviais e flexibilidade. |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                              |
| -------------- | ------------------------------------------------------ |
| `conta_direta` | O jogador resolve uma operação ou expressão explícita. |

**Tipos de resposta:**

| answer_type  | expected_answer                                 | accepted_answers                                    |
| ------------ | ----------------------------------------------- | --------------------------------------------------- |
| `integer`    | Número inteiro.                                 | Lista de inteiros equivalentes (normalmente vazia). |
| `decimal`    | Número decimal.                                 | Lista de decimais equivalentes.                     |
| `expression` | Expressão matemática equivalente.               | Lista de expressões equivalentes.                   |
| `term_set`   | Lista de termos ou fatores de uma decomposição. | Lista de conjuntos equivalentes em outra ordem.     |

### 2.4. Normalização de respostas

A normalização é responsabilidade do avaliador, não do gerador. Ainda assim, o contrato precisa ser explícito para evitar ambiguidade.

- **Inteiros:** remover espaços e separadores de milhar `.`; aceitar sinal `+` opcional; rejeitar letras e símbolos desconhecidos. Ex.: `1.000` e `1000` são equivalentes.
- **Decimais:** aceitar vírgula ou ponto como separador decimal. Quando ambos aparecem, o último separador é o decimal e o outro é separador de milhar. Ex.: `1.234,5` e `1,234.5` são equivalentes.
- **Expressões:** normalizar espaços; aceitar `×` e `*`, `÷` e `/`, `−` e `-`. A reordenação comutativa só é aceita quando o gerador declara `commutative: true`.
- **Conjuntos de termos:** para decomposições aditivas, comparar multiconjuntos de parcelas; para decomposições multiplicativas, comparar multiconjuntos de fatores. A ordem não importa, salvo quando o gerador exigir uma forma específica (ex.: valor posicional).

Quando `accepted_answers` estiver vazio, apenas `expected_answer` é válido. Quando preenchido, o gerador deve listar todas as formas equivalentes que aceita, e não apenas uma amostra.

### 2.5. Fronteiras entre geradores

Algumas habilidades se sobrepõem conceitualmente. Para evitar exercícios ambíguos, valem as seguintes fronteiras:

- **Decomposição (`GER-ARI-005`):** o foco é **representar** o número em partes. Pode usar uma operação como contexto, mas a resposta esperada é a decomposição, não o resultado final.
- **Compensação (`GER-ARI-006`):** o foco é **transformar** a expressão em outra equivalente e mais simples, ancorada em uma base conveniente. Não basta quebrar um número em partes; é preciso usar o ajuste para uma base.
- **Operações combinadas (`GER-ARI-007`):** o foco é a **ordem, a prioridade e o planejamento** entre operações. Estratégias de decomposição e compensação podem aparecer, mas a dificuldade principal vem da estrutura da expressão.
- **Adição, subtração, multiplicação e divisão:** o foco é a operação em si. Estratégias auxiliares são permitidas na explicação, desde que a resposta não dependa de outra habilidade.

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                    |
| ---------------- | ------------------------------------------------------------ |
| ID               | Identificador único do gerador (`GER-ARI-00x`).              |
| Habilidade       | Habilidade trabalhada pelo exercício e seu `skill_id`.       |
| Objetivo         | Competência que o exercício pretende desenvolver.            |
| Estratégias      | Formas de raciocínio estimuladas.                            |
| Parâmetros       | Características utilizadas na geração, com tipo e faixa.     |
| Faixas por nível | Limites numéricos concretos para cada nível nominal.         |
| Algoritmo        | Passos determinísticos de geração, com validação e rejeição. |
| Validação        | Regras para garantir a validade do exercício.                |
| Distratores      | Alternativas erradas plausíveis, derivadas de erros comuns.  |
| Explicação       | Estratégia de resolução apresentada ao jogador, em template. |
| Exemplos         | Pelo menos um exemplo por nível.                             |

Os geradores devem ser independentes do sistema de progressão. Sua responsabilidade é produzir exercícios válidos conforme os parâmetros recebidos e a semente fornecida.

---

## 4. Geradores

Nas tabelas de faixas, `proximidade_base` indica as bases que o gerador **pode** usar; `nenhuma` permanece sempre permitida. Isso permite que um nível habilitado para compensação também gere exercícios sem valores próximos de base.

## 4.1. GER-ARI-001 — Adição

**Habilidade:** Adição (`ari.adicao`).

**Objetivo:** desenvolver a capacidade de somar números mentalmente, explorando agrupamentos, decomposição e complementação.

### Estratégias estimuladas

- Decomposição de parcelas.
- Agrupamento de números.
- Complementos de 10, 100 e outras potências.
- Compensação.
- Associação de parcelas convenientes.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                          |
| -------------------- | ------- | -------------------------------------------------- |
| `num_parcelas`       | inteiro | Número de valores envolvidos na soma.              |
| `max_parcela`        | inteiro | Limite superior de cada parcela.                   |
| `max_digitos`        | inteiro | Número máximo de algarismos das parcelas.          |
| `max_reagrupamentos` | inteiro | Número máximo de "vai-um" na soma coluna a coluna. |
| `proximidade_base`   | enum    | `nenhuma`, `dezena`, `centena`, `milhar`.          |
| `distribuicao`       | enum    | `uniforme`, `balanceada`, `assimetrica`.           |
| `max_resultado`      | inteiro | Limite superior do resultado.                      |

### Faixas por nível

| Nível           | parcelas | max_parcela | max_digitos | max_reagrup. | max_resultado | proximidade_base                |
| --------------- | -------- | ----------- | ----------- | ------------ | ------------- | ------------------------------- |
| `inicial`       | 2        | 20          | 2           | 0–1          | 40            | `nenhuma`                       |
| `basico`        | 2        | 99          | 2           | 1            | 198           | `nenhuma`                       |
| `intermediario` | 2–3      | 999         | 3           | 2            | 2997          | `dezena` ou `centena`           |
| `avancado`      | 3–4      | 999         | 3           | 3            | 3996          | `dezena` ou `centena`           |
| `superior`      | 3–5      | 9999        | 4           | 4            | 49995         | `dezena`, `centena` ou `milhar` |

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `num_parcelas` dentro da faixa permitida.
3. Sortear cada parcela em `[1, max_parcela]`, respeitando `max_digitos` e `distribuicao`.
4. Se `proximidade_base` não for `nenhuma`, substituir uma parcela por um valor a até 2 unidades da base sorteada.
5. Calcular a soma e contar os reagrupamentos em base 10.
6. Validar; se falhar, retentar até `max_attempts` (padrão 100).
7. Escolher o template de explicação conforme a estrutura final.

### Regras de validação

- A soma deve ser maior ou igual a zero e menor ou igual a `max_resultado`.
- Nenhuma parcela pode ser zero; parcelas devem ser positivas.
- O número de reagrupamentos não pode exceder `max_reagrupamentos`.
- Cada parcela deve respeitar `max_parcela` e `max_digitos`.
- Evitar repetir a mesma tupla de parcelas na janela de variedade (seção 7).
- Evitar somas triviais, como uma parcela igual a zero ou duas parcelas iguais a 1.

### Distratores

- Esquecer de somar o "vai-um" na coluna seguinte.
- Somar cada coluna sem reagrupar.
- Erro de complemento ao arredondar uma parcela.
- Confundir dezena com unidade ao decompor.
- Arredondar uma parcela e não devolver o ajuste.

### Explicação (template)

> Podemos compensar `{a}` para `{base}` e somar `{b}`: `{base} + {b} = {parcial}`. Como somamos `{d}` a mais, subtraímos `{d}`: `{parcial} − {d} = {resultado}`.

Alternativa por decomposição:

> Decomponha `{a}` em `{a1} + {a2}`; some `{b}` a `{a1}` e depois some `{a2}`.

### Exemplos por nível

- **Inicial:** `8 + 7`; `12 + 5`.
- **Básico:** `38 + 27`.
- **Intermediário:** `99 + 46`; `125 + 75 + 38`.
- **Avançado:** `247 + 198 + 105`.
- **Superior:** `1.250 + 3.480 + 2.005 + 995`.

---

## 4.2. GER-ARI-002 — Subtração

**Habilidade:** Subtração (`ari.subtracao`).

**Objetivo:** desenvolver a capacidade de calcular diferenças mentalmente, identificando relações entre o minuendo e o subtraendo.

### Estratégias estimuladas

- Decomposição do subtraendo.
- Contagem progressiva.
- Compensação.
- Aproximação de dezenas e centenas.
- Identificação de diferenças.

### Parâmetros de geração

| Parâmetro            | Tipo     | Descrição                                       |
| -------------------- | -------- | ----------------------------------------------- |
| `max_minuendo`       | inteiro  | Limite superior do número inicial.              |
| `max_subtraendo`     | inteiro  | Limite superior do número retirado.             |
| `min_diferenca`      | inteiro  | Diferença mínima entre minuendo e subtraendo.   |
| `max_diferenca`      | inteiro  | Diferença máxima entre minuendo e subtraendo.   |
| `max_reagrupamentos` | inteiro  | Número máximo de empréstimos na subtração.      |
| `proximidade_base`   | enum     | `nenhuma`, `dezena`, `centena`, `milhar`.       |
| `permite_negativo`   | booleano | Habilita resultados negativos (padrão `false`). |

### Faixas por nível

| Nível           | max_minuendo | max_subtraendo | min_diferenca | max_diferenca | max_reagrup. | proximidade_base                | permite_negativo |
| --------------- | ------------ | -------------- | ------------- | ------------- | ------------ | ------------------------------- | ---------------- |
| `inicial`       | 20           | 10             | 1             | 10            | 0            | `nenhuma`                       | `false`          |
| `basico`        | 99           | 50             | 5             | 50            | 1            | `nenhuma`                       | `false`          |
| `intermediario` | 999          | 500            | 20            | 500           | 2            | `dezena` ou `centena`           | `false`          |
| `avancado`      | 999          | 999            | 1             | 100           | 2            | `dezena` ou `centena`           | `false`          |
| `superior`      | 9999         | 9999           | 50            | 5000          | 3            | `dezena`, `centena` ou `milhar` | `false`          |

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas.
2. Sortear o minuendo em `[min_diferenca + 1, max_minuendo]`.
3. Sortear o subtraendo em `[1, min(minuendo, max_subtraendo)]`.
4. Ajustar para que a diferença respeite `[min_diferenca, max_diferenca]`; se necessário, sortear novamente.
5. Se `proximidade_base` não for `nenhuma`, aproximar o minuendo ou o subtraendo de uma base conveniente.
6. Calcular a diferença e contar os reagrupamentos.
7. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Se `permite_negativo` for `false`, garantir `minuendo ≥ subtraendo`.
- Respeitar `max_minuendo`, `max_subtraendo` e a faixa de diferença.
- O número de reagrupamentos não pode exceder `max_reagrupamentos`.
- Evitar subtrair zero.
- Evitar que a dificuldade dependa apenas do tamanho dos números: considerar reagrupamentos e proximidade de base.
- Evitar repetir o mesmo par na janela de variedade.

### Distratores

- Subtrair o algarismo menor do maior em cada coluna, mesmo quando o minuendo é menor.
- Esquecer de "emprestar" uma unidade da ordem seguinte.
- Compensar no sentido errado, somando onde deveria subtrair.
- Interromper a contagem progressiva antes de completar a diferença.
- Apresentar resultado negativo quando não permitido.

### Explicação (template)

> Podemos transformar `{a} − {b}` em `{a} − {base} + {d} = {parcial} + {d} = {resultado}`, aproximando o subtraendo de `{base}`.

Alternativa por contagem progressiva:

> Partimos de `{b}` e contamos até `{a}`: `{b} + {r1} = {base}` e `{base} + {r2} = {a}`, logo `{r1} + {r2} = {resultado}`.

### Exemplos por nível

- **Inicial:** `19 − 10`; `18 − 8`.
- **Básico:** `52 − 28`.
- **Intermediário:** `103 − 48`; `500 − 175`.
- **Avançado:** `503 − 498`; `312 − 297`.
- **Superior:** `1.000 − 675`; `8.542 − 3.897`.

---

## 4.3. GER-ARI-003 — Multiplicação

**Habilidade:** Multiplicação (`ari.multiplicacao`).

**Objetivo:** desenvolver a capacidade de multiplicar mentalmente, reconhecendo propriedades e decompondo fatores para simplificar operações.

### Estratégias estimuladas

- Decomposição de fatores.
- Propriedade distributiva.
- Dobro e metade.
- Multiplicação por 5, 9, 10, 11, 25 e 100.
- Compensação de fatores.
- Reconhecimento de padrões multiplicativos.

### Parâmetros de geração

| Parâmetro      | Tipo     | Descrição                                                                                             |
| -------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| `num_fatores`  | inteiro  | Número de fatores (2 ou 3).                                                                           |
| `max_fator`    | inteiro  | Limite superior de cada fator.                                                                        |
| `max_digitos`  | inteiro  | Número máximo de algarismos de cada fator.                                                            |
| `max_produto`  | inteiro  | Limite superior do produto.                                                                           |
| `estruturas`   | conjunto | Subconjunto de `tabuada`, `fator_simples`, `dezena`, `decomponivel`, `proximo_de_100`, `compensavel`. |
| `propriedades` | conjunto | Propriedades que o exercício deve explorar.                                                           |
| `max_etapas`   | inteiro  | Número máximo de etapas mentais.                                                                      |

Definições das estruturas:

- `tabuada`: todos os fatores com 1 dígito.
- `fator_simples`: presença de um fator igual a 5, 9, 10, 11, 25 ou 100.
- `dezena`: pelo menos um fator múltiplo de 10.
- `decomponivel`: pelo menos um fator que se decompõe em fatores menores (ex.: `16 = 8 × 2`).
- `proximo_de_100`: um fator a até 2 unidades de 100.
- `compensavel`: um fator próximo de uma base conveniente (ex.: 25, 50, 99, 125).

### Faixas por nível

| Nível           | fatores | max_fator | max_digitos | max_produto | estruturas                                      | propriedades                          |
| --------------- | ------- | --------- | ----------- | ----------- | ----------------------------------------------- | ------------------------------------- |
| `inicial`       | 2       | 10        | 1           | 100         | `tabuada`, `fator_simples`                      | ×5, ×10                               |
| `basico`        | 2       | 99        | 2           | 1.000       | `tabuada`, `fator_simples`, `dezena`            | distributiva, ×5, ×10, ×25, ×100      |
| `intermediario` | 2       | 999       | 3           | 10.000      | `decomponivel`, `fator_simples`, `dezena`       | distributiva, dobro e metade, ×5, ×25 |
| `avancado`      | 2–3     | 999       | 3           | 100.000     | `decomponivel`, `proximo_de_100`, `compensavel` | distributiva, compensação, ×9, ×11    |
| `superior`      | 3       | 9999      | 4           | 1.000.000   | `decomponivel`, `proximo_de_100`, `compensavel` | todas                                 |

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas.
2. Sortear `num_fatores` e os fatores dentro de `[2, max_fator]`, respeitando `max_digitos`.
3. Sortear uma das `estruturas` permitidas e aplicá-la: para `dezena`, um fator deve ser múltiplo de 10; para `proximo_de_100`, um fator deve estar a até 2 unidades de 100; para `compensavel`, usar fator próximo de uma base; para `fator_simples`, incluir um dos fatores especiais.
4. Calcular o produto e estimar as etapas mentais da estratégia pretendida.
5. Validar; se falhar, retentar até `max_attempts`.
6. Selecionar a propriedade e o template de explicação adequados.

### Regras de validação

- Fatores devem ser maiores ou iguais a 2; evitar 0 e 1.
- O produto deve ser menor ou igual a `max_produto`.
- As propriedades exploradas devem ser matematicamente válidas.
- O número de etapas mentais não pode exceder `max_etapas`.
- Evitar repetir a mesma estrutura de fatores na janela de variedade.
- Em `basico`, se ambos os fatores tiverem dois algarismos, garantir que o produto caiba em `max_produto`; caso contrário, forçar um fator de um algarismo ou potência de 10.

### Distratores

- Erro de tabuada (resultado a menos ou a mais).
- Esquecer o zero ao multiplicar por uma dezena.
- Aplicar a distributiva a apenas um dos termos.
- Compensar no sentido errado.
- Inverter dobro e metade.
- Somar em vez de multiplicar.

### Explicação (template)

> `{a} × {b} = ({base} − {d}) × {b} = {base × b} − {d × b} = {resultado}`.

Alternativa por decomposição:

> Decomponha `{a}` em `{a1} + {a2}`; calcule `{a1} × {b}` e `{a2} × {b}` e some os resultados.

### Exemplos por nível

- **Inicial:** `6 × 7`; `9 × 8`.
- **Básico:** `14 × 5`; `23 × 10`; `25 × 4`.
- **Intermediário:** `25 × 16`; `48 × 5`; `125 × 8`.
- **Avançado:** `99 × 18`; `125 × 24`; `102 × 12`.
- **Superior:** `12 × 25 × 32`; `101 × 99 × 3`.

---

## 4.4. GER-ARI-004 — Divisão

**Habilidade:** Divisão (`ari.divisao`).

**Objetivo:** desenvolver a capacidade de dividir mentalmente, reconhecendo relações multiplicativas e decompondo valores.

### Estratégias estimuladas

- Relação entre multiplicação e divisão.
- Decomposição do dividendo.
- Divisão por fatores.
- Identificação de múltiplos.
- Simplificação de operações.
- Reconhecimento de divisões exatas.

### Parâmetros de geração

| Parâmetro       | Tipo     | Descrição                                                     |
| --------------- | -------- | ------------------------------------------------------------- |
| `max_dividendo` | inteiro  | Limite superior do dividendo.                                 |
| `max_divisor`   | inteiro  | Limite superior do divisor.                                   |
| `min_divisor`   | inteiro  | Limite inferior do divisor (mínimo 2).                        |
| `max_quociente` | inteiro  | Limite superior do quociente.                                 |
| `exato`         | booleano | Exige resto zero quando `true`.                               |
| `max_resto`     | inteiro  | Resto máximo permitido quando `exato` é `false`.              |
| `estrutura`     | enum     | `tabuada`, `divisor_dezena`, `decomponivel`, `simplificavel`. |

### Faixas por nível

| Nível           | max_dividendo | max_divisor | min_divisor | max_quociente | exato             | max_resto | estrutura                          |
| --------------- | ------------- | ----------- | ----------- | ------------- | ----------------- | --------- | ---------------------------------- |
| `inicial`       | 50            | 5           | 2           | 10            | `true`            | 0         | `tabuada`                          |
| `basico`        | 100           | 10          | 2           | 20            | `true`            | 0         | `tabuada` ou `divisor_dezena`      |
| `intermediario` | 1.000         | 50          | 2           | 100           | `true`            | 0         | `divisor_dezena` ou `decomponivel` |
| `avancado`      | 10.000        | 100         | 2           | 500           | `true`            | 0         | `simplificavel`                    |
| `superior`      | 100.000       | 999         | 2           | 5.000         | `true` ou `false` | 9         | `simplificavel` ou `decomponivel`  |

### Algoritmo de geração

1. Ler o nível nominal, derivar as faixas e sortear a `estrutura` permitida.
2. Sortear o divisor em `[min_divisor, max_divisor]`.
3. Sortear o quociente em `[1, max_quociente]`.
4. Calcular o dividendo. Se `exato` for `true`, `dividendo = divisor × quociente`; caso contrário, somar um resto em `[0, max_resto]`.
5. Verificar se o dividendo respeita `max_dividendo`; se não, reduzir o quociente ou sortear novamente.
6. Ajustar os valores à `estrutura` sorteada (ex.: divisor múltiplo de 10 ou dividendo decomponível).
7. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- O divisor deve ser diferente de zero e maior ou igual a `min_divisor`.
- Quando `exato` for `true`, o resto deve ser zero.
- Quando `exato` for `false`, o resto deve ser menor que o divisor e menor ou igual a `max_resto`.
- O quociente deve ser menor ou igual a `max_quociente`.
- O dividendo deve ser menor ou igual a `max_dividendo`.
- Evitar divisor igual a 1.
- Não introduzir conhecimentos ainda não contemplados pelo nível (ex.: frações e números não inteiros).

### Distratores

- Esquecer o resto quando ele existe.
- Trocar dividendo e divisor.
- Erro de tabuada no quociente.
- Simplificar de forma incorreta.
- Perder um zero no quociente.

### Explicação (template)

> `{dividendo} ÷ {divisor} = ({p1} + {p2}) ÷ {divisor} = {p1 ÷ divisor} + {p2 ÷ divisor} = {resultado}`.

Alternativa por relação inversa:

> Pergunte "qual número multiplicado por `{divisor}` resulta em `{dividendo}`?" Como `{divisor} × {quociente} = {dividendo}`, o quociente é `{quociente}`.

### Exemplos por nível

- **Inicial:** `24 ÷ 4`; `35 ÷ 5`.
- **Básico:** `96 ÷ 8`; `80 ÷ 10`.
- **Intermediário:** `225 ÷ 15`; `864 ÷ 12`; `1.000 ÷ 25`.
- **Avançado:** `4.096 ÷ 64`; `3.456 ÷ 12`.
- **Superior:** `12.500 ÷ 25`; `1.000 ÷ 12 = 83` com resto `4` (quando resto permitido).

---

## 4.5. GER-ARI-005 — Decomposição numérica

**Habilidade:** Decomposição numérica (`ari.decomposicao`).

**Objetivo:** desenvolver a capacidade de representar números por meio de partes menores e utilizar essas representações para simplificar cálculos.

### Estratégias estimuladas

- Decomposição por valor posicional.
- Separação em parcelas convenientes.
- Decomposição aditiva.
- Decomposição multiplicativa.
- Agrupamento de parcelas.

### Parâmetros de geração

| Parâmetro            | Tipo     | Descrição                                                     |
| -------------------- | -------- | ------------------------------------------------------------- |
| `numero_referencia`  | inteiro  | Valor que será decomposto.                                    |
| `tipo`               | enum     | `posicional`, `aditiva`, `multiplicativa`.                    |
| `qtd_partes`         | inteiro  | Número de componentes da decomposição.                        |
| `restricao`          | enum     | `potencias_de_10`, `parcelas_inteiras`, `fatores`, `livre`.   |
| `aplicacao`          | enum     | `nenhuma`, `adicao`, `subtracao`, `multiplicacao`, `divisao`. |
| `permitir_multiplas` | booleano | Aceita mais de uma decomposição válida.                       |

### Faixas por nível

| Nível           | número_referencia | tipo                          | qtd_partes | restricao           | aplicacao               | multiplas |
| --------------- | ----------------- | ----------------------------- | ---------- | ------------------- | ----------------------- | --------- |
| `inicial`       | 0–99 (2 dígitos)  | `posicional`                  | 2          | `potencias_de_10`   | `nenhuma`               | `false`   |
| `basico`        | 10–999            | `aditiva`                     | 2          | `parcelas_inteiras` | `adicao`                | `false`   |
| `intermediario` | 100–9.999         | `aditiva`                     | 3–4        | `parcelas_inteiras` | `adicao` ou `subtracao` | `true`    |
| `avancado`      | 100–9.999         | `aditiva` ou `multiplicativa` | 2–3        | `fatores`           | `multiplicacao`         | `true`    |
| `superior`      | 100–99.999        | `aditiva` ou `multiplicativa` | 2–5        | `livre`             | qualquer                | `true`    |

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas.
2. Sortear `numero_referencia` dentro da faixa.
3. Escolher o `tipo` permitido e gerar uma decomposição canônica:
   - `posicional`: algarismo × potência de 10;
   - `aditiva`: parcelas inteiras que somam o número;
   - `multiplicativa`: fatores cujo produto é o número.
4. Se `aplicacao` não for `nenhuma`, montar o enunciado no contexto da operação, sem pedir o resultado final.
5. Se `permitir_multiplas` for `true`, gerar também decomposições alternativas válidas.
6. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Garantir equivalência entre o número original e a decomposição: soma igual ao número (aditiva/posicional) ou produto igual ao número (multiplicativa).
- Em `posicional`, cada parte deve ser um algarismo multiplicado por potência de 10.
- Em `multiplicativa`, não usar fator 1 e não usar mais fatores que o necessário.
- Evitar decomposições sem relação com a `aplicacao` escolhida.
- Quando `permitir_multiplas` for `true`, aceitar todas as decomposições matematicamente válidas, não uma única forma.
- Não exigir uma estratégia única quando várias forem adequadas.

### Distratores

- Confundir valor posicional (ex.: tratar `47` como `4 + 7`).
- Incluir uma parte que não soma ao total.
- Decomposição que altera o valor original.
- Introduzir fator 1 desnecessário.
- Escolher uma decomposição que não ajuda na aplicação proposta.

### Explicação (template)

> `{numero}` pode ser escrito como `{parte1} + {parte2} + ...`, o que permite calcular `{aplicacao}` com mais facilidade.

Para multiplicativa:

> `{numero} = {fator1} × {fator2}`, então `{aplicacao}` fica mais simples usando essa fatoração.

### Exemplos por nível

- **Inicial:** decompor `47` em dezenas e unidades (`40 + 7`).
- **Básico:** representar `86` como `80 + 6`.
- **Intermediário:** representar `2.048` como `2.000 + 40 + 8`.
- **Avançado:** reescrever `48 × 5` como `40 × 5 + 8 × 5`.
- **Superior:** encontrar decomposições convenientes para `125 × 16`, como `(100 + 25) × 16` ou `125 × 8 × 2`.

---

## 4.6. GER-ARI-006 — Compensação

**Habilidade:** Compensação (`ari.compensacao`).

**Objetivo:** desenvolver a capacidade de transformar operações em expressões equivalentes, utilizando valores próximos e mais convenientes.

### Estratégias estimuladas

- Aproximação de dezenas e centenas.
- Ajuste de parcelas.
- Ajuste de fatores.
- Compensação positiva e negativa.
- Transformação de expressões equivalentes.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                         |
| -------------------- | ------- | ------------------------------------------------- |
| `operacao`           | enum    | `adicao`, `subtracao`, `multiplicacao`.           |
| `base`               | enum    | `10`, `20`, `50`, `100`, `200`, `1000`.           |
| `max_distancia_base` | inteiro | Distância máxima entre o valor original e a base. |
| `tipo_ajuste`        | enum    | `positivo`, `negativo`, `ambos`.                  |
| `qtd_ajustes`        | inteiro | Número de compensações necessárias.               |
| `max_etapas`         | inteiro | Número máximo de etapas mentais.                  |

### Faixas por nível

| Nível           | operacao                | base                 | max_distancia_base | tipo_ajuste | qtd_ajustes | max_etapas |
| --------------- | ----------------------- | -------------------- | ------------------ | ----------- | ----------- | ---------- |
| `inicial`       | `adicao` ou `subtracao` | `10` ou `20`         | 1                  | `ambos`     | 1           | 2          |
| `basico`        | `adicao` ou `subtracao` | `50` ou `100`        | 3                  | `ambos`     | 1           | 3          |
| `intermediario` | `adicao` ou `subtracao` | `50`, `100` ou `200` | 5                  | `ambos`     | 1–2         | 4          |
| `avancado`      | `multiplicacao`         | `100`                | 2                  | `ambos`     | 1           | 4          |
| `superior`      | qualquer                | `100` ou `1000`      | 10                 | `ambos`     | 2           | 5          |

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas.
2. Sortear a operação e a base permitidas.
3. Sortear um valor original a até `max_distancia_base` da base.
4. Construir a expressão original e a expressão compensada equivalente.
5. Verificar se a compensação realmente simplifica: a distância deve ser pequena em relação à base (ver validação).
6. Calcular as etapas da estratégia e validar; se falhar, retentar até `max_attempts`.
7. Registrar a expressão compensada em `accepted_answers` quando houver mais de uma forma válida.

### Regras de validação

- Garantir equivalência matemática exata entre a expressão original e a compensada.
- Para uma compensação ser considerada vantajosa, a distância à base deve ser no máximo 10% da base (ex.: até 10 para base 100).
- Verificar se os ajustes positivos e negativos estão corretos e se não foram aplicados duas vezes.
- Evitar exercícios em que a compensação aumente o número de etapas ou torne o cálculo mais difícil.
- Permitir estratégias alternativas de resolução e registrá-las em `accepted_answers`.
- Em multiplicação, garantir que a propriedade distributiva foi aplicada corretamente a todos os termos.

### Distratores

- Compensar no sentido errado (somar quando deveria subtrair).
- Aplicar o ajuste duas vezes.
- Esquecer de devolver o ajuste ao final.
- Aplicar o ajuste ao fator errado.
- Assumir uma equivalência falsa entre as expressões.

### Explicação (template)

> `{a} {op} {b}` pode ser reescrito como `{base} {op} {b} {sinal} {d}`, porque `{a} = {base} {sinal} {d}`. Assim, o cálculo fica mais simples.

Para multiplicação:

> `{a} × {b} = ({base} {sinal} {d}) × {b} = {base} × {b} {sinal} {d} × {b} = {resultado}`.

### Exemplos por nível

- **Inicial:** `9 + 6 = 10 + 5`; `18 − 9 = 18 − 10 + 1`.
- **Básico:** `49 + 26 → 50 + 25`; `103 − 48 → 103 − 50 + 2`.
- **Intermediário:** `98 + 47 → 100 + 45`; `197 − 99 → 197 − 100 + 1`.
- **Avançado:** `99 × 16 → 100 × 16 − 16`; `98 × 15 → 100 × 15 − 2 × 15`.
- **Superior:** `98 × 103 → (100 − 2) × (100 + 3) = 10.000 + 300 − 200 − 6`.

---

## 4.7. GER-ARI-007 — Operações combinadas

**Habilidade:** Operações combinadas (`ari.operacoes-combinadas`).

**Objetivo:** desenvolver a capacidade de resolver mentalmente expressões com múltiplas operações, respeitando suas relações e prioridades.

### Estratégias estimuladas

- Ordem das operações.
- Agrupamento.
- Decomposição.
- Simplificação de expressões.
- Identificação de operações equivalentes.
- Planejamento de etapas.

### Parâmetros de geração

| Parâmetro           | Tipo     | Descrição                                          |
| ------------------- | -------- | -------------------------------------------------- |
| `num_operacoes`     | inteiro  | Número de operações presentes.                     |
| `tipos_operacao`    | conjunto | `+`, `−`, `×`, `÷`.                                |
| `num_operandos`     | inteiro  | Número de valores envolvidos.                      |
| `prioridade`        | booleano | Presença de operações com prioridades diferentes.  |
| `agrupamento`       | enum     | `nenhum`, `um_nivel`, `aninhado`.                  |
| `max_intermediario` | inteiro  | Limite dos resultados parciais.                    |
| `max_resultado`     | inteiro  | Limite do resultado final.                         |
| `permite_negativo`  | booleano | Permite intermediários negativos (padrão `false`). |

### Faixas por nível

| Nível           | num_operacoes | tipos_operacao     | num_operandos | prioridade      | agrupamento              | max_intermediario | max_resultado |
| --------------- | ------------- | ------------------ | ------------- | --------------- | ------------------------ | ----------------- | ------------- |
| `inicial`       | 2             | `+`, `−`           | 3             | `false` (mesma) | `nenhum`                 | 20                | 20            |
| `basico`        | 2             | `+`, `−`, `×`      | 3             | `true`          | `nenhum`                 | 50                | 50            |
| `intermediario` | 3             | `+`, `−`, `×`, `÷` | 4             | `true`          | `nenhum` ou `um_nivel`   | 100               | 100           |
| `avancado`      | 3–4           | `+`, `−`, `×`, `÷` | 4–5           | `true`          | `um_nivel` ou `aninhado` | 1.000             | 1.000         |
| `superior`      | 4–5           | `+`, `−`, `×`, `÷` | 5–6           | `true`          | `um_nivel` ou `aninhado` | 10.000            | 10.000        |

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas.
2. Sortear `num_operacoes`, `tipos_operacao` e a estrutura de `agrupamento`.
3. Gerar a árvore de expressão respeitando a prioridade e os parênteses.
4. Preencher os operandos de forma que os resultados intermediários e o resultado final respeitem as faixas.
5. Para cada divisão, garantir divisor diferente de zero e, nesta versão, divisão exata.
6. Calcular o resultado e validar; se falhar, retentar até `max_attempts`.
7. Selecionar o template de explicação que destaca a ordem das operações.

### Regras de validação

- Respeitar a prioridade das operações e os agrupamentos.
- Garantir que todos os divisores sejam diferentes de zero.
- Nesta versão, toda divisão deve ser exata, para manter a resposta inteira.
- Controlar os resultados intermediários: se `permite_negativo` for `false`, todos devem ser maiores ou iguais a zero.
- Respeitar `max_intermediario` e `max_resultado`.
- Evitar expressões excessivamente longas: não exceder `num_operacoes` e `num_operandos`.
- Garantir que a dificuldade esteja relacionada ao raciocínio exigido, não apenas à quantidade de símbolos.

### Distratores

- Resolver da esquerda para a direita, ignorando a prioridade.
- Ignorar os parênteses.
- Esquecer o resto em uma divisão.
- Errar uma operação intermediária.
- Trocar um sinal.
- Dividir por zero em um passo intermediário.

### Explicação (template)

> Primeiro resolvemos `{operacao_prioritaria}`: `{parcial1}`. Depois, `{operacao_restante}`: `{resultado}`. A multiplicação e a divisão têm prioridade sobre a adição e a subtração.

### Exemplos por nível

- **Inicial:** `8 + 5 − 3`; `12 − 4 + 6`.
- **Básico:** `6 × 4 + 8`; `50 − 6 × 7`.
- **Intermediário:** `120 ÷ 4 + 15 × 2`; `7 × 8 − 15 + 20`.
- **Avançado:** `(25 + 15) ÷ 5 + 12`; `3 × (20 − 8) + 4 × 5`.
- **Superior:** `(120 ÷ 4 + 15) × 2 − 18 ÷ 3`.

---

## 5. Parâmetros gerais de dificuldade

A dificuldade dos exercícios não deverá depender exclusivamente da quantidade de algarismos.

O sistema deverá considerar diferentes dimensões, cada uma avaliada em uma escala de **1 a 5**:

| Dimensão      | 1                            | 3                       | 5                                        | O que controla                                     |
| ------------- | ---------------------------- | ----------------------- | ---------------------------------------- | -------------------------------------------------- |
| Magnitude     | operandos até 20             | operandos até 999       | operandos a partir de 10.000             | Tamanho dos números.                               |
| Estrutura     | valores redondos e regulares | valores mistos          | valores irregulares ou próximos de bases | Organização e composição dos valores.              |
| Etapas        | 1 etapa mental               | 3 etapas                | 5 ou mais etapas                         | Quantidade de operações ou transformações mentais. |
| Reagrupamento | nenhum                       | 2 reagrupamentos        | 4 ou mais reagrupamentos                 | Necessidade de reorganizar valores posicionais.    |
| Familiaridade | tabuada e potências          | decomposições comuns    | estruturas incomuns                      | Presença de padrões numéricos conhecidos.          |
| Flexibilidade | caminho único                | dois caminhos possíveis | múltiplos caminhos com escolha           | Quantidade de estratégias possíveis.               |
| Dependências  | apenas fundamentos           | duas habilidades        | várias habilidades                       | Conhecimentos necessários para resolver.           |

### Cálculo do índice composto

Cada dimensão `d_i` recebe um valor inteiro de 1 a 5. O índice composto é calculado por média ponderada:

| Dimensão      | Peso |
| ------------- | ---- |
| Magnitude     | 0,20 |
| Estrutura     | 0,20 |
| Etapas        | 0,15 |
| Reagrupamento | 0,15 |
| Familiaridade | 0,10 |
| Flexibilidade | 0,10 |
| Dependências  | 0,10 |

```
score = clamp(round(Σ peso_i × d_i), 1, 5)
```

O `score` é a dificuldade efetiva do exercício e pode diferir do nível nominal. Ele é o valor usado pelo seletor e pelo modelo do jogador; o nível nominal serve para derivar as faixas de geração.

Um exercício com números grandes não será necessariamente mais difícil do que outro com números pequenos. Por isso, o nível nominal **não** deve ser tratado como sinônimo de magnitude.

---

## 6. Semente e reprodutibilidade

A reprodutibilidade é obrigatória, pois o desafio do dia e os duelos exigem que todos os jogadores recebam a mesma sequência.

- Toda geração recebe uma `seed_base` inteira, fornecida pelo motor de jogo.
- A semente de cada instância é derivada de forma determinística:

```
seed_instancia = hash32(seed_base, generator_id, sequence_index)
```

- `hash32` deve ser uma função documentada e estável (ex.: FNV-1a de 32 bits). Sua implementação não pode variar entre plataformas.
- O gerador deve usar um PRNG determinístico documentado (ex.: Mulberry32 ou xoshiro128**), inicializado com `seed_instancia`.
- É proibido usar `Math.random`, relógio do sistema, fuso horário, locale ou qualquer fonte de entropia externa.
- A mesma combinação de `seed_base`, `generator_id` e `sequence_index` deve produzir exatamente os mesmos parâmetros, o mesmo enunciado, a mesma resposta, os mesmos distratores e a mesma explicação.
- Rejeições também devem ser determinísticas: a sequência de retentativas faz parte da geração e não pode depender de estado externo.

---

## 7. Regras gerais de geração e validação

Todos os geradores devem respeitar as seguintes regras:

1. **Validade matemática:** todo exercício precisa possuir uma resposta correta e verificável.
2. **Objetivo cognitivo:** cada exercício deve ter uma habilidade e uma finalidade de aprendizagem identificáveis.
3. **Controle de dificuldade:** os parâmetros devem respeitar o nível solicitado e as faixas correspondentes.
4. **Variedade:** evitar repetição excessiva de estruturas numéricas. Manter uma janela configurável (padrão 20 exercícios) e rejeitar estrutura já usada nessa janela quando houver alternativa.
5. **Equivalência:** aceitar diferentes estratégias e representações quando forem matematicamente válidas, registrando-as em `accepted_answers`.
6. **Consistência:** exercícios equivalentes em complexidade devem apresentar dificuldades semelhantes.
7. **Independência:** os geradores não devem controlar o progresso do jogador nem decidir qual exercício será apresentado.
8. **Reprodutibilidade:** seguir o contrato de semente da seção 6.
9. **Distratores:** todo exercício deve ter distratores plausíveis, derivados de erros comuns, nunca iguais à resposta correta nem triviais.
10. **Limite de rejeição:** cada geração pode tentar no máximo `max_attempts` (padrão 100). Se esgotar, o motor deve receber um erro estruturado, e não um exercício inválido.
11. **Enunciado:** o `statement` deve ser claro, em português do Brasil, e não pode revelar a resposta nem a estratégia.
12. **Isolamento de responsabilidades:** o gerador produz a instância; normalização, pontuação, adaptação e exibição pertencem a outros componentes.

---

## 8. Contrato de saída dos geradores

Cada gerador deverá produzir uma instância estruturada de exercício compatível com a tabela abaixo. A estrutura definitiva poderá ser adaptada durante a implementação do motor, mas estes campos são o mínimo esperado.

| Campo              | Tipo                    | Obrigatório | Descrição                                           |
| ------------------ | ----------------------- | ----------- | --------------------------------------------------- |
| `exercise_id`      | string                  | sim         | Identificador único da instância.                   |
| `generator_id`     | string                  | sim         | Identificador do gerador (`GER-ARI-00x`).           |
| `skill_id`         | string                  | sim         | Habilidade principal exercitada (`ari.*`).          |
| `challenge_type`   | string                  | sim         | Tipo de desafio; nesta versão, `conta_direta`.      |
| `level`            | string                  | sim         | Nível nominal solicitado (`inicial` a `superior`).  |
| `parameters`       | objeto                  | sim         | Parâmetros efetivamente usados na geração.          |
| `difficulty`       | objeto                  | sim         | `level`, `dimensions` e `score` conforme a seção 5. |
| `statement`        | string                  | sim         | Enunciado apresentado ao jogador.                   |
| `answer_type`      | string                  | sim         | `integer`, `decimal`, `expression` ou `term_set`.   |
| `expected_answer`  | número, string ou lista | sim         | Resposta correta.                                   |
| `accepted_answers` | lista                   | não         | Outras respostas equivalentes aceitas.              |
| `distractors`      | lista                   | sim         | Alternativas erradas plausíveis.                    |
| `explanation`      | string                  | sim         | Estratégia de resolução.                            |
| `seed`             | inteiro                 | sim         | Semente usada na geração.                           |
| `metadata`         | objeto                  | não         | Dados auxiliares, como `sequence_index`.            |

### Exemplo de instância

```json
{
	"exercise_id": "ex_9f3c2a",
	"generator_id": "GER-ARI-001",
	"skill_id": "ari.adicao",
	"challenge_type": "conta_direta",
	"level": "intermediario",
	"parameters": {
		"num_parcelas": 2,
		"max_parcela": 999,
		"max_digitos": 3,
		"max_reagrupamentos": 2,
		"max_resultado": 2997,
		"proximidade_base": "centena",
		"distribuicao": "balanceada"
	},
	"difficulty": {
		"level": "intermediario",
		"dimensions": {
			"magnitude": 3,
			"estrutura": 4,
			"etapas": 2,
			"reagrupamento": 2,
			"familiaridade": 3,
			"flexibilidade": 3,
			"dependencias": 2
		},
		"score": 3
	},
	"statement": "Quanto é 99 + 46?",
	"answer_type": "integer",
	"expected_answer": 145,
	"accepted_answers": [],
	"distractors": [135, 146, 144],
	"explanation": "Compense 99 para 100: 100 + 46 = 146. Como somamos 1 a mais, subtraímos 1: 146 − 1 = 145.",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

O exemplo acima é ilustrativo. O motor pode acrescentar campos, desde que preserve os existentes e mantenha a compatibilidade das versões anteriores.
