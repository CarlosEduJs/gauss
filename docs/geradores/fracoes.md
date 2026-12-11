# Gauss — Especificação dos Geradores de Frações

**Versão:** 1.0

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da habilidade **Frações**, da área de **Relações numéricas**.

O propósito dessa habilidade é desenvolver a compreensão de frações como partes de um inteiro e como relações entre números, estimulando:

- leitura e interpretação de frações;
- cálculo de uma fração de uma quantidade;
- reconhecimento de frações equivalentes;
- simplificação por fatores comuns;
- comparação de frações por diferentes estratégias.

Os exercícios devem priorizar o raciocínio sobre a representação e a relação entre numerador, denominador e quantidade, não apenas a aplicação mecânica de regras.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem apenas exercícios do tipo **conta direta**. Operações com frações (adição, subtração, multiplicação e divisão), números mistos, reta numérica, ordenação completa e integração com decimais ou porcentagens serão tratados em especificações próprias, reaproveitando o mesmo contrato de saída.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores de frações. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                   | skill_id      |
| ----------- | ---------------------------- | ------------- |
| GER-FRA-001 | Fração de uma quantidade     | `rel.fracoes` |
| GER-FRA-002 | Equivalência e simplificação | `rel.fracoes` |
| GER-FRA-003 | Comparação de frações        | `rel.fracoes` |

Os três geradores trabalham a mesma habilidade canônica, **Frações**, definida em `docs/habilidades.md`. Eles representam recortes cognitivos diferentes dentro dessa habilidade:

- **GER-FRA-001:** relação entre fração e quantidade;
- **GER-FRA-002:** equivalência e forma irredutível;
- **GER-FRA-003:** comparação de valores fracionários.

O `skill_id` segue o padrão `rel.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços. A área é **Relações numéricas**; por isso o prefixo é `rel.`.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                     |
| --------------- | ------ | ------------------------------------------------------------------------- |
| `inicial`       | 1      | Introdução da habilidade com frações simples e apoio em relações diretas. |
| `basico`        | 2      | Prática com uma dificuldade adicional controlada.                         |
| `intermediario` | 3      | Comparação e equivalência com mais de uma etapa.                          |
| `avancado`      | 4      | Valores maiores, frações impróprias e critérios menos diretos.            |
| `superior`      | 5      | Múltiplas etapas, valores próximos e escolha de estratégia.               |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------- |
| `conta_direta` | O jogador resolve uma pergunta explícita sobre uma fração, uma quantidade ou uma comparação. |

**Tipos de resposta:**

| answer_type | expected_answer                              | accepted_answers                                    |
| ----------- | -------------------------------------------- | --------------------------------------------------- |
| `integer`   | Número inteiro.                              | Lista de inteiros equivalentes (normalmente vazia). |
| `fraction`  | Fração no formato `"numerador/denominador"`. | Normalmente vazia; a equivalência é matemática.     |

O tipo `fraction` estende o contrato compartilhado dos geradores. Ele é usado apenas nesta especificação e deve ser tratado pelo avaliador como um tipo próprio, com regras de normalização e equivalência definidas na seção 2.4.

Os tipos `decimal`, `expression` e `term_set` permanecem reservados para outras habilidades e outras especificações. Nesta versão, frações não são aceitas como decimais, expressões ou listas de termos.

### 2.4. Normalização de respostas

A normalização é responsabilidade do avaliador, não do gerador. Ainda assim, o contrato precisa ser explícito para evitar ambiguidade.

- **Inteiros:** remover espaços e separadores de milhar `.`; aceitar sinal `+` opcional; rejeitar letras e símbolos desconhecidos. Ex.: `1.000` e `1000` são equivalentes.
- **Frações:** aceitar `a/b`, `a / b` e `a⁄b`; remover espaços; exigir numerador e denominador inteiros; exigir denominador maior que zero; rejeitar denominador zero; rejeitar sinais negativos; rejeitar números mistos e decimais nesta versão.
- **Forma canônica:** toda fração usada como **resposta** ou como **alternativa de comparação** é armazenada na forma irredutível, com denominador positivo. Ex.: a resposta `6/8` é armazenada como `3/4`. Frações que aparecem apenas no enunciado podem não estar irredutíveis, como em uma igualdade do tipo `3/4 = 9/12`.
- **Equivalência:** duas frações são equivalentes quando representam o mesmo valor. A comparação deve usar produtos cruzados com inteiros, sem conversão para ponto flutuante.

O tipo `fraction` possui o parâmetro **`forma_esperada`**, que define o critério de aceitação:

| `forma_esperada` | Critério                                                                        | Exemplo                                                  |
| ---------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `irredutivel`    | A resposta precisa ser equivalente à esperada **e** estar em forma irredutível. | Para `18/24`, apenas `3/4` é aceito; `6/8` não é.        |
| `equivalente`    | Qualquer fração matematicamente equivalente à esperada é aceita.                | Para `3/4`, as formas `3/4`, `6/8` e `9/12` são aceitas. |

Quando `accepted_answers` estiver vazio:

- para `integer`, apenas `expected_answer` é válido;
- para `fraction` com `forma_esperada = "equivalente"`, qualquer fração equivalente é válida;
- para `fraction` com `forma_esperada = "irredutivel"`, apenas a forma irredutível equivalente é válida.

> **Exceção ao contrato de `accepted_answers`:** em `fraction`, não é possível listar todas as formas equivalentes. Por isso, o avaliador compara valores matemáticos, e não apenas strings. Quando `forma_esperada = "irredutivel"`, também verifica se a forma apresentada está reduzida.

Os distratores seguem o mesmo critério de aceitação da resposta:

- com `forma_esperada = "equivalente"`, um distrator não pode ser matematicamente equivalente à resposta;
- com `forma_esperada = "irredutivel"`, um distrator pode ser matematicamente equivalente à resposta, desde que não esteja irredutível. Ex.: para a resposta `3/4`, a fração `6/8` é um distrator válido, pois não está simplificada.

**Exemplos de normalização:**

| Entrada | `forma_esperada` | Resultado                                               |
| ------- | ---------------- | ------------------------------------------------------- |
| `6/8`   | `irredutivel`    | Rejeitada, pois não está irredutível.                   |
| `6/8`   | `equivalente`    | Aceita, pois equivale a `3/4`.                          |
| `3 / 4` | `irredutivel`    | Aceita, pois equivale a `3/4` e está irredutível.       |
| `3/0`   | qualquer         | Rejeitada, pois o denominador é zero.                   |
| `1 3/4` | qualquer         | Rejeitada nesta versão; números mistos não são aceitos. |
| `0,75`  | qualquer         | Rejeitada nesta versão; a resposta deve ser uma fração. |

### 2.5. Termos e formatos

| Termo              | Definição                                                               |
| ------------------ | ----------------------------------------------------------------------- |
| Fração própria     | Fração com numerador positivo menor que o denominador. Ex.: `3/4`.      |
| Fração imprópria   | Fração com numerador maior que o denominador. Ex.: `7/4`.               |
| Fração irredutível | Fração cujo numerador e denominador têm máximo divisor comum igual a 1. |
| Fração equivalente | Fração que representa o mesmo valor que outra. Ex.: `3/4` e `9/12`.     |
| Fração unitária    | Fração com numerador igual a 1. Ex.: `1/5`.                             |
| Benchmark          | Valor de referência usado para comparação, como `1/2` ou `1`.           |

Nesta versão:

- frações que representam números inteiros (numerador múltiplo do denominador), incluindo 1, não são geradas;
- frações negativas não são geradas;
- números mistos não são gerados nem aceitos;
- frações impróprias só aparecem nos níveis `avancado` e `superior`.

### 2.6. Fronteiras entre geradores

Algumas habilidades se sobrepõem conceitualmente. Para evitar exercícios ambíguos, valem as seguintes fronteiras:

- **Fração de uma quantidade (`GER-FRA-001`):** o foco é calcular uma parte de uma quantidade inteira. A resposta é a quantidade resultante, não uma fração. O gerador pode usar divisão e multiplicação, mas o objetivo não é treinar divisão isoladamente.
- **Equivalência e simplificação (`GER-FRA-002`):** o foco é transformar a representação da fração sem alterar seu valor. A resposta é uma fração irredutível ou um termo ausente de uma igualdade entre frações.
- **Comparação de frações (`GER-FRA-003`):** o foco é decidir qual fração é maior ou menor. A resposta é uma das frações apresentadas. Não se pede ordenação completa nesta versão.
- **Divisão (`GER-ARI-004`):** o foco é o quociente e o resto entre inteiros. Frações não são usadas como resposta nesse gerador.
- **Decimais, porcentagens e proporções:** não são usados nesta versão. Conversões entre frações, decimais e porcentagens pertencem a especificações próprias.
- **Operações com frações:** soma, subtração, multiplicação e divisão de frações não fazem parte desta versão.

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                    |
| ---------------- | ------------------------------------------------------------ |
| ID               | Identificador único do gerador (`GER-FRA-00x`).              |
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

Nas tabelas de faixas, os valores indicam os limites permitidos para o nível nominal. O gerador deve sortear apenas combinações que satisfaçam **todas** as restrições ao mesmo tempo. Quando uma combinação violar alguma restrição, ela deve ser rejeitada e a geração deve retentar até `max_attempts` (padrão 100).

## 4.1. GER-FRA-001 — Fração de uma quantidade

**Habilidade:** Frações (`rel.fracoes`).

**Objetivo:** desenvolver a capacidade de calcular uma fração de uma quantidade inteira, compreendendo o papel do denominador (em quantas partes dividir) e do numerador (quantas partes tomar).

### Estratégias estimuladas

- Dividir a quantidade pelo denominador e multiplicar pelo numerador.
- Reconhecer que o denominador indica a divisão e o numerador indica a multiplicação.
- Simplificar a fração antes de calcular.
- Usar a relação entre fração própria e complemento da quantidade.
- Interpretar frações impróprias como mais de um inteiro.

### Parâmetros de geração

| Parâmetro                  | Tipo     | Descrição                                                  |
| -------------------------- | -------- | ---------------------------------------------------------- |
| `denominador`              | inteiro  | Número de partes em que a quantidade é dividida.           |
| `numerador`                | inteiro  | Número de partes tomadas.                                  |
| `quantidade`               | inteiro  | Quantidade total, sempre múltipla do denominador.          |
| `fator_escala`             | inteiro  | Valor `k` tal que `quantidade = denominador × k`.          |
| `parte`                    | inteiro  | Resultado da divisão `quantidade ÷ denominador`.           |
| `resultado`                | inteiro  | Resultado de `numerador × k` ou `parte × numerador`.       |
| `tipo_fracao`              | enum     | `propria` ou `impropria`.                                  |
| `simplificavel`            | booleano | Indica se a fração pode ser simplificada antes do cálculo. |
| `numerador_simplificado`   | inteiro  | Numerador irredutível, quando `simplificavel = true`.      |
| `denominador_simplificado` | inteiro  | Denominador irredutível, quando `simplificavel = true`.    |
| `max_denominador`          | inteiro  | Limite superior do denominador no nível.                   |
| `max_quantidade`           | inteiro  | Limite superior da quantidade no nível.                    |
| `max_resultado`            | inteiro  | Limite superior do resultado no nível.                     |

### Faixas por nível

| Nível           | denominador | numerador própria     | numerador imprópria                   | quantidade máx. | fator `k` | resultado máx. | simplificável |
| --------------- | ----------- | --------------------- | ------------------------------------- | --------------- | --------- | -------------- | ------------- |
| `inicial`       | 2–5         | 1 a `denominador − 1` | —                                     | 40              | 2–8       | 20             | não           |
| `basico`        | 2–10        | 1 a `denominador − 1` | —                                     | 100             | 2–10      | 50             | sim ou não    |
| `intermediario` | 3–12        | 1 a `denominador − 1` | —                                     | 500             | 2–20      | 200            | sim ou não    |
| `avancado`      | 4–20        | 1 a `denominador − 1` | `denominador + 1` a `2 × denominador` | 2.000           | 2–50      | 1.000          | sim           |
| `superior`      | 5–50        | 1 a `denominador − 1` | `denominador + 1` a `2 × denominador` | 10.000          | 2–100     | 5.000          | sim ou não    |

Observações:

- O numerador nunca é múltiplo do denominador, para evitar frações que representam números inteiros, como `1` ou `2`.
- A faixa de numerador é um limite; valores múltiplos do denominador são rejeitados.
- Em `inicial`, a fração é sempre própria e irredutível.
- Em `avancado` e `superior`, a fração pode ser imprópria, mas continua sendo escrita como fração, sem número misto.
- A quantidade é sempre um múltiplo do denominador, garantindo resultado inteiro.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo_fracao` entre os tipos permitidos no nível.
3. Sortear `denominador` dentro da faixa.
4. Sortear `numerador` dentro da faixa correspondente ao tipo:
   - `propria`: `1 ≤ numerador < denominador`;
   - `impropria`: `denominador < numerador ≤ 2 × denominador`.
5. Ajustar `simplificavel`:
   - se `simplificavel = true`, exigir `mdc(numerador, denominador) > 1`;
   - se `simplificavel = false`, exigir `mdc(numerador, denominador) = 1`.
6. Sortear `fator_escala` `k` de modo que:
   - `k ≥ 2`;
   - `quantidade = denominador × k ≤ max_quantidade`;
   - `resultado = numerador × k ≤ max_resultado`.
7. Calcular `quantidade` e `resultado`.
8. Montar o enunciado, a resposta e a explicação.
9. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- O denominador deve ser maior ou igual a 2.
- O numerador deve ser positivo e não pode ser múltiplo do denominador.
- A quantidade deve ser positiva e múltipla do denominador.
- O fator `k` deve ser inteiro e maior ou igual a 2.
- O resultado deve ser inteiro, positivo e menor ou igual a `max_resultado`.
- A quantidade deve ser menor ou igual a `max_quantidade`.
- O denominador deve ser menor ou igual a `max_denominador`.
- Se `simplificavel = true`, `mdc(numerador, denominador) > 1`.
- Se `simplificavel = false`, `mdc(numerador, denominador) = 1`.
- Não gerar fração que represente um número inteiro.
- Não gerar resultado zero.
- Evitar repetir a mesma tripla `(numerador, denominador, quantidade)` na janela de variedade.
- O fator `k` deve ser maior ou igual a 2, garantindo que a etapa de divisão não seja trivial.

### Distratores

- Inverter a operação: dividir pelo numerador e multiplicar pelo denominador.
- Calcular apenas `quantidade ÷ denominador` e esquecer de multiplicar pelo numerador.
- Calcular apenas `quantidade × numerador` e esquecer de dividir pelo denominador.
- Calcular o complemento `quantidade − resultado` quando a pergunta pede a parte tomada.
- Errar a tabuada ao multiplicar a parte pelo numerador.
- Arredondar a divisão quando a quantidade não é múltipla do denominador (o que não deve ocorrer nesta versão).

Os distratores devem ser inteiros, distintos entre si, diferentes do resultado e não negativos.

### Explicação (template)

Para fração irredutível:

> Divida `{quantidade}` por `{denominador}`: `{quantidade} ÷ {denominador} = {parte}`. Depois, multiplique pelas `{numerador}` partes: `{parte} × {numerador} = {resultado}`.

Para fração simplificável:

> Simplifique `{numerador}/{denominador}` para `{numerador_simplificado}/{denominador_simplificado}`. Divida `{quantidade}` por `{denominador_simplificado}`: `{quantidade} ÷ {denominador_simplificado} = {parte}`. Depois, multiplique por `{numerador_simplificado}`: `{parte} × {numerador_simplificado} = {resultado}`.

Para fração imprópria:

> `{numerador}/{denominador}` representa mais de um inteiro. Divida `{quantidade}` por `{denominador}` e multiplique o resultado por `{numerador}`: `{quantidade} ÷ {denominador} = {parte}` e `{parte} × {numerador} = {resultado}`.

### Exemplos por nível

- **Inicial:** `1/2 de 10 = 5`; `3/4 de 20 = 15`.
- **Básico:** `3/5 de 60 = 36`; `7/10 de 60 = 42`.
- **Intermediário:** `5/8 de 240 = 150`; `7/12 de 240 = 140`.
- **Avançado:** `7/4 de 120 = 210`; `11/6 de 180 = 330`.
- **Superior:** `13/8 de 800 = 1.300`; `17/12 de 600 = 850`.

---

## 4.2. GER-FRA-002 — Equivalência e simplificação

**Habilidade:** Frações (`rel.fracoes`).

**Objetivo:** desenvolver a capacidade de reconhecer frações equivalentes, simplificar frações por fatores comuns e completar igualdades entre frações.

### Estratégias estimuladas

- Dividir numerador e denominador por um mesmo fator.
- Reconhecer o máximo divisor comum.
- Multiplicar numerador e denominador por um mesmo número.
- Identificar a forma irredutível.
- Completar termos ausentes em igualdades entre frações.
- Verificar equivalência por produtos cruzados.

### Parâmetros de geração

| Parâmetro                  | Tipo    | Descrição                                                                                                                                      |
| -------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `tipo`                     | enum    | `simplificar` ou `completar`.                                                                                                                  |
| `numerador_origem`         | inteiro | Numerador da fração original.                                                                                                                  |
| `denominador_origem`       | inteiro | Denominador da fração original.                                                                                                                |
| `fator_comum`              | inteiro | Fator `k` usado na simplificação; em `simplificar`, a fração original é `(a × k)/(b × k)` com `a/b` irredutível, então `k` coincide com o MDC. |
| `numerador_simplificado`   | inteiro | Numerador após a simplificação.                                                                                                                |
| `denominador_simplificado` | inteiro | Denominador após a simplificação.                                                                                                              |
| `multiplicador`            | inteiro | Fator `k` usado para gerar uma fração equivalente.                                                                                             |
| `lacuna`                   | enum    | `numerador` ou `denominador`, em `completar`.                                                                                                  |
| `valor_conhecido`          | inteiro | Termo conhecido da igualdade, em `completar`.                                                                                                  |
| `valor_alvo`               | inteiro | Termo que falta na igualdade, em `completar`.                                                                                                  |
| `forma_esperada`           | enum    | `irredutivel` ou `equivalente`.                                                                                                                |
| `max_denominador`          | inteiro | Limite superior do denominador no nível.                                                                                                       |
| `max_valor_alvo`           | inteiro | Limite superior dos termos da igualdade em `completar`.                                                                                        |

### Faixas por nível

| Nível           | tipos                      | denominador origem | numerador origem      | fator comum | multiplicador `k` | valor alvo máx. | tipo de fração       |
| --------------- | -------------------------- | ------------------ | --------------------- | ----------- | ----------------- | --------------- | -------------------- |
| `inicial`       | `simplificar`, `completar` | 2–10               | 1 a `denominador − 1` | 2–3         | 2–4               | 12              | própria              |
| `basico`        | `simplificar`, `completar` | 2–20               | 1 a `denominador − 1` | 2–5         | 2–6               | 40              | própria              |
| `intermediario` | `simplificar`, `completar` | 3–50               | 1 a `denominador − 1` | 2–10        | 2–8               | 100             | própria              |
| `avancado`      | `simplificar`, `completar` | 4–100              | 1 a `2 × denominador` | 2–20        | 2–10              | 200             | própria ou imprópria |
| `superior`      | `simplificar`, `completar` | 5–200              | 1 a `2 × denominador` | 2–50        | 2–12              | 500             | própria ou imprópria |

Observações:

- Em `simplificar`, a fração original é construída como `(a × k)/(b × k)`, com `a/b` irredutível e `k ≥ 2`; a resposta é `a/b`. Nesse caso, `denominador origem` é o denominador original `b × k`, e `fator comum` é `k`.
- Em `completar`, a fração de referência é irredutível e o multiplicador é maior ou igual a 2. Nesse caso, `denominador origem` é o denominador da fração de referência, e `multiplicador` é `k`.
- O numerador nunca é múltiplo do denominador.
- A faixa de numerador é um limite; valores múltiplos do denominador são rejeitados.
- Em `avancado` e `superior`, a fração pode ser imprópria.
- A coluna `fator comum` se aplica apenas a `simplificar`; as colunas `multiplicador` e `valor alvo máx.` se aplicam apenas a `completar`.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Se `tipo = "simplificar"`:
   1. Sortear uma fração de referência irredutível `a/b`, respeitando a faixa de denominador e o tipo de fração do nível, com `a` positivo e `a` não múltiplo de `b`.
   2. Sortear `fator_comum` `k` dentro da faixa do nível.
   3. Calcular `numerador_origem = a × k` e `denominador_origem = b × k`.
   4. Verificar se `denominador_origem ≤ max_denominador` e se o numerador respeita a faixa do tipo de fração.
   5. Definir `numerador_simplificado = a`, `denominador_simplificado = b` e `forma_esperada = "irredutivel"`.
   6. A resposta é `a/b`.
4. Se `tipo = "completar"`:
   1. Sortear uma fração de referência irredutível `a/b`, respeitando a faixa de denominador e o tipo de fração do nível, com `a` positivo e `a` não múltiplo de `b`.
   2. Sortear `multiplicador` `k` dentro da faixa.
   3. Calcular a fração equivalente `(a × k)/(b × k)`.
   4. Verificar se `b × k ≤ max_valor_alvo` e `a × k ≤ max_valor_alvo`.
   5. Sortear `lacuna`: `numerador` ou `denominador`.
   6. Se `lacuna = "numerador"`, o valor conhecido é `b × k` e o valor alvo é `a × k`.
   7. Se `lacuna = "denominador"`, o valor conhecido é `a × k` e o valor alvo é `b × k`.
   8. A resposta é o `valor_alvo`, com `answer_type = "integer"`.
5. Montar o enunciado, a resposta e a explicação.
6. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

Para `simplificar`:

- `denominador_origem ≥ 2`.
- `1 ≤ numerador_origem` e `numerador_origem ≠ denominador_origem`.
- `mdc(numerador_origem, denominador_origem) = fator_comum > 1`.
- A forma simplificada deve ser irredutível: `mdc(numerador_simplificado, denominador_simplificado) = 1`.
- A forma simplificada deve ser diferente da original.
- O denominador simplificado deve ser positivo.
- O denominador original deve respeitar `max_denominador`.
- O fator comum deve estar dentro da faixa do nível.
- O numerador original deve respeitar a faixa do tipo de fração do nível.
- O tipo de fração (própria ou imprópria) deve respeitar o nível.
- A resposta deve ser armazenada na forma irredutível.
- `parameters.forma_esperada` deve ser `"irredutivel"`.

Para `completar`:

- A fração de referência deve ser irredutível: `mdc(a, b) = 1`.
- O multiplicador deve ser inteiro e maior ou igual a 2.
- O valor alvo e o valor conhecido devem ser inteiros positivos.
- O valor alvo e o valor conhecido devem ser menores ou iguais a `max_valor_alvo`.
- A igualdade entre as frações deve ser exata: `a/b = (a × k)/(b × k)`.
- O denominador da fração equivalente deve ser maior ou igual a 2.
- Evitar que o valor alvo seja igual ao valor conhecido.
- Evitar completar uma igualdade em que o multiplicador seja 1.

Regras gerais:

- Não gerar fração que represente um número inteiro.
- Não gerar numerador ou denominador zero.
- Evitar repetir a mesma igualdade ou a mesma fração na janela de variedade.
- Os distratores devem ser rejeitados pelo critério de `forma_esperada`.
- Em `simplificar`, distratores podem ser equivalentes à resposta, desde que não estejam irredutíveis. Um distrator irredutível equivalente seria aceito e é proibido.
- Em `completar`, distratores não podem ser iguais ao valor alvo.

### Distratores

Para `simplificar`:

- Apresentar a fração original sem simplificar.
- Inverter numerador e denominador.
- Dividir apenas o numerador pelo fator comum.
- Dividir apenas o denominador pelo fator comum.
- Usar um fator comum que não divide ambos os termos.
- Dividir por um fator que não é o MDC e deixar a fração parcialmente simplificada.
- Somar ou subtrair 1 de um dos termos.

Para `completar`:

- Multiplicar o numerador pelo próprio denominador em vez de usar o multiplicador.
- Somar o multiplicador ao numerador em vez de multiplicar.
- Usar o denominador da outra fração como resposta.
- Calcular o complemento do valor alvo.
- Errar a tabuada ao multiplicar o numerador ou o denominador.
- Trocar numerador e denominador na igualdade.

Os distratores devem ser inteiros positivos ou frações válidas, distintos entre si, diferentes da resposta e rejeitados pelo critério de aceitação. Em `simplificar`, frações equivalentes não reduzidas, como `6/8` para a resposta `3/4`, são distratores válidos.

### Explicação (template)

Para `simplificar`:

> `{numerador_origem}` e `{denominador_origem}` têm fator comum `{fator_comum}`. Dividindo os dois termos por `{fator_comum}`: `{numerador_origem} ÷ {fator_comum} = {numerador_simplificado}` e `{denominador_origem} ÷ {fator_comum} = {denominador_simplificado}`. Logo, `{numerador_origem}/{denominador_origem} = {numerador_simplificado}/{denominador_simplificado}`.

Para `completar` com lacuna no numerador:

> O denominador foi multiplicado por `{multiplicador}`: `{denominador_origem} × {multiplicador} = {denominador_destino}`. Faça o mesmo com o numerador: `{numerador_origem} × {multiplicador} = {valor_alvo}`. Logo, `{numerador_origem}/{denominador_origem} = {valor_alvo}/{denominador_destino}`.

Para `completar` com lacuna no denominador:

> O numerador foi multiplicado por `{multiplicador}`: `{numerador_origem} × {multiplicador} = {numerador_destino}`. Faça o mesmo com o denominador: `{denominador_origem} × {multiplicador} = {valor_alvo}`. Logo, `{numerador_origem}/{denominador_origem} = {numerador_destino}/{valor_alvo}`.

### Exemplos por nível

- **Inicial:** `6/8 = 3/4`; `1/2 = ?/4` (resposta `2`); `3/4 = ?/8` (resposta `6`).
- **Básico:** `15/20 = 3/4`; `2/3 = ?/12` (resposta `8`).
- **Intermediário:** `18/24 = 3/4`; `5/7 = ?/35` (resposta `25`).
- **Avançado:** `42/70 = 3/5`; `7/9 = ?/63` (resposta `49`).
- **Superior:** `105/70 = 3/2`; `11/13 = ?/143` (resposta `121`).

---

## 4.3. GER-FRA-003 — Comparação de frações

**Habilidade:** Frações (`rel.fracoes`).

**Objetivo:** desenvolver a capacidade de comparar frações, escolhendo a maior ou a menor entre quatro alternativas, com apoio em benchmarks, denominadores comuns, numeradores iguais e produtos cruzados.

### Estratégias estimuladas

- Comparar frações com o mesmo denominador pelos numeradores.
- Comparar frações com o mesmo numerador pelo tamanho do denominador.
- Usar `1/2` ou `1` como benchmark.
- Comparar por produtos cruzados.
- Comparar frações próximas de 1 usando complementos.
- Eliminar alternativas por estimativa antes do cálculo exato.

### Parâmetros de geração

| Parâmetro           | Tipo     | Descrição                                                                 |
| ------------------- | -------- | ------------------------------------------------------------------------- |
| `alvo`              | enum     | `maior` ou `menor`.                                                       |
| `fracoes`           | lista    | Quatro frações candidatas, cada uma com numerador e denominador.          |
| `criterio`          | enum     | `mesmo_denominador`, `mesmo_numerador`, `um_meio` ou `produtos_cruzados`. |
| `resposta`          | fração   | Fração vencedora, em forma irredutível.                                   |
| `max_denominador`   | inteiro  | Limite superior dos denominadores no nível.                               |
| `max_numerador`     | inteiro  | Limite superior dos numeradores no nível.                                 |
| `permite_impropria` | booleano | Indica se frações impróprias são permitidas.                              |
| `forma_esperada`    | enum     | Nesta versão, sempre `equivalente`.                                       |

### Faixas por nível

| Nível           | frações | denominador        | numerador             | critério                         | tipo de fração       |
| --------------- | ------- | ------------------ | --------------------- | -------------------------------- | -------------------- |
| `inicial`       | 4       | 5–10, todos iguais | 1 a `denominador − 1` | `mesmo_denominador`              | própria              |
| `basico`        | 4       | 2–12               | mesmo numerador       | `mesmo_numerador`                | própria              |
| `intermediario` | 4       | 3–20               | 1 a `denominador − 1` | `produtos_cruzados`              | própria              |
| `avancado`      | 4       | 4–50               | 1 a `denominador − 1` | `produtos_cruzados` ou `um_meio` | própria              |
| `superior`      | 4       | 5–100              | 1 a `2 × denominador` | `produtos_cruzados` ou `um_meio` | própria ou imprópria |

Observações:

- Sempre são apresentadas exatamente quatro frações.
- A resposta é uma das quatro frações apresentadas.
- As frações são armazenadas em forma irredutível.
- Não pode haver empates nem frações equivalentes entre as alternativas.
- Nas comparações com benchmark `1/2`, pelo menos uma fração deve ficar abaixo de `1/2` e pelo menos uma deve ficar acima.
- Frações que representam números inteiros não são permitidas.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `alvo` entre `maior` e `menor`.
3. Sortear `criterio` entre os critérios permitidos no nível.
4. Gerar quatro frações candidatas de acordo com o critério:
   - `mesmo_denominador`: sortear um denominador e quatro numeradores distintos;
   - `mesmo_numerador`: sortear um numerador e quatro denominadores distintos;
   - `um_meio`: gerar frações próximas de `1/2`, com pelo menos uma abaixo e uma acima;
   - `produtos_cruzados`: gerar quatro frações com denominadores variados.
5. Simplificar cada fração e remover duplicatas ou equivalentes; se sobrarem menos de quatro frações, retentar.
6. Calcular o valor de cada fração por produtos cruzados.
7. Verificar se há um único maior e um único menor; se houver empate, retentar.
8. Definir a resposta conforme o `alvo`.
9. Montar o enunciado, a resposta e a explicação.
10. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Gerar exatamente quatro frações.
- Cada denominador deve ser maior ou igual a 2.
- Cada numerador deve ser positivo e não pode ser múltiplo do denominador.
- Cada fração deve ser armazenada em forma irredutível.
- Não pode haver duas frações equivalentes entre as alternativas.
- Não pode haver empate entre o maior valor e o segundo maior, nem entre o menor e o segundo menor.
- A resposta deve ser única.
- Em `mesmo_denominador`, todos os denominadores devem ser iguais e os numeradores distintos.
- Em `mesmo_numerador`, todos os numeradores devem ser iguais e os denominadores distintos.
- Em `um_meio`, pelo menos uma fração deve ser menor que `1/2` e pelo menos uma deve ser maior que `1/2`.
- Em `produtos_cruzados`, os denominadores devem ser suficientemente variados para que a comparação não seja imediata por igualdade de denominadores.
- Frações impróprias só são permitidas em `avancado` e `superior`.
- A resposta deve ser uma das frações apresentadas.
- O denominador e o numerador devem respeitar `max_denominador` e `max_numerador`.
- `parameters.forma_esperada` deve ser `"equivalente"`.

### Distratores

Os três distratores são as outras três frações apresentadas, excluindo a resposta correta. Eles devem ser:

- distintos entre si;
- diferentes da resposta;
- não equivalentes à resposta;
- canônicos e irredutíveis;
- plausíveis para o critério sorteado.

Erros comuns que os distratores podem representar:

- escolher a fração com maior numerador sem considerar o denominador;
- escolher a fração com maior denominador;
- confundir numerador e denominador;
- comparar apenas os complementos em relação a 1;
- usar `1/2` como referência e inverter a conclusão;
- considerar que a fração com números maiores é sempre maior.

### Explicação (template)

Para `mesmo_denominador`:

> Os denominadores são iguais, então basta comparar os numeradores. Como `{numerador_maior} > {numerador_menor}`, a maior fração é `{resposta}`.

Para `mesmo_numerador`:

> Os numeradores são iguais. Quanto menor o denominador, maior a fração, pois as partes são maiores. Por isso, a maior fração é `{resposta}`.

Para `um_meio`:

> Use `1/2` como referência: `{fracao_acima}` está acima de `1/2` e `{fracao_abaixo}` está abaixo. Entre as frações acima de `1/2`, compare os valores para concluir que a maior é `{resposta}`.

Para `produtos_cruzados`:

> Compare as frações multiplicando em cruz. Para `{a}/{b}` e `{c}/{d}`, calcule `{a} × {d}` e `{c} × {b}`. O maior produto indica a maior fração. Repetindo a comparação entre as candidatas, a maior é `{resposta}`.

Para `menor`, os templates devem ser adaptados trocando "maior" por "menor" e invertendo a conclusão.

### Exemplos por nível

- **Inicial:** `1/8, 3/8, 5/8, 7/8`; a maior é `7/8`.
- **Básico:** `3/4, 3/5, 3/7, 3/8`; a maior é `3/4`.
- **Intermediário:** `2/3, 3/5, 5/8, 7/12`; a maior é `2/3`.
- **Avançado:** `5/9, 6/11, 7/13, 8/15`; a maior é `5/9`.
- **Superior:** `17/12, 11/8, 7/5, 13/7`; a maior é `13/7`.

---

## 5. Parâmetros gerais de dificuldade

A dificuldade dos exercícios não deverá depender exclusivamente da magnitude dos números.

O sistema deverá considerar diferentes dimensões, cada uma avaliada em uma escala de **1 a 5**:

| Dimensão      | 1                                               | 3                                                | 5                                                         | O que controla                                        |
| ------------- | ----------------------------------------------- | ------------------------------------------------ | --------------------------------------------------------- | ----------------------------------------------------- |
| Magnitude     | numeradores e denominadores até 10              | valores até 50                                   | valores a partir de 200                                   | Tamanho dos termos e das quantidades.                 |
| Estrutura     | mesma estrutura simples, como mesmo denominador | equivalência ou comparação com uma transformação | estruturas mistas, frações impróprias ou valores próximos | Organização e composição das frações.                 |
| Etapas        | 1 etapa mental                                  | 3 etapas                                         | 5 ou mais etapas                                          | Quantidade de operações ou transformações mentais.    |
| Reagrupamento | nenhuma transformação de representação          | uma equivalência                                 | várias equivalências encadeadas                           | Necessidade de transformar a representação da fração. |
| Familiaridade | frações comuns e denominadores pequenos         | frações menos comuns                             | frações incomuns ou valores próximos                      | Presença de padrões numéricos conhecidos.             |
| Flexibilidade | caminho único                                   | dois caminhos possíveis                          | múltiplos caminhos com escolha                            | Quantidade de estratégias possíveis.                  |
| Dependências  | apenas fundamentos                              | duas habilidades                                 | várias habilidades                                        | Conhecimentos necessários para resolver.              |

> **Observação:** nesta especificação, a dimensão **Reagrupamento** mede transformações de representação (equivalências), não transporte posicional da aritmética inteira.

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

### Diretrizes por gerador

- **GER-FRA-001:** a dificuldade cresce com o denominador, o fator `k`, o resultado e a presença de fração imprópria ou simplificável. A etapa central é dividir e multiplicar.
- **GER-FRA-002:** a dificuldade cresce com o tamanho dos termos, o número de fatores comuns, a necessidade de calcular o MDC, a presença de frações impróprias e a mudança entre lacuna no numerador e lacuna no denominador.
- **GER-FRA-003:** a dificuldade cresce com a proximidade entre as frações, a variedade de denominadores, a presença de frações impróprias e a necessidade de comparar mais de um par de candidatas.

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
- A simplificação de frações deve usar aritmética inteira e uma implementação estável de MDC, sem depender de ponto flutuante.

---

## 7. Regras gerais de geração e validação

Todos os geradores devem respeitar as seguintes regras:

1. **Validade matemática:** todo exercício precisa possuir uma resposta correta e verificável.
2. **Objetivo cognitivo:** cada exercício deve ter uma habilidade e uma finalidade de aprendizagem identificáveis.
3. **Controle de dificuldade:** os parâmetros devem respeitar o nível solicitado e as faixas correspondentes.
4. **Variedade:** evitar repetição excessiva de estruturas numéricas. Manter uma janela configurável (padrão 20 exercícios) e rejeitar estrutura já usada nessa janela quando houver alternativa.
5. **Equivalência:** aceitar diferentes representações matematicamente válidas. Para `fraction`, a equivalência é feita por valor, não por string; `accepted_answers` pode ficar vazio.
6. **Consistência:** exercícios equivalentes em complexidade devem apresentar dificuldades semelhantes.
7. **Independência:** os geradores não devem controlar o progresso do jogador nem decidir qual exercício será apresentado.
8. **Reprodutibilidade:** seguir o contrato de semente da seção 6.
9. **Distratores:** todo exercício deve ter distratores plausíveis, derivados de erros comuns, nunca aceitos como resposta correta nem triviais. Com `forma_esperada = "equivalente"`, distratores não podem ser matematicamente equivalentes à resposta; com `forma_esperada = "irredutivel"`, distratores podem ser equivalentes, desde que não estejam irredutíveis.
10. **Limite de rejeição:** cada geração pode tentar no máximo `max_attempts` (padrão 100). Se esgotar, o motor deve receber um erro estruturado, e não um exercício inválido.
11. **Enunciado:** o `statement` deve ser claro, em português do Brasil, e não pode revelar a resposta nem a estratégia.
12. **Isolamento de responsabilidades:** o gerador produz a instância; normalização, pontuação, adaptação e exibição pertencem a outros componentes.

### Regras específicas de frações

- O denominador deve ser sempre maior ou igual a 2.
- O denominador nunca pode ser zero.
- Numeradores e denominadores devem ser inteiros positivos.
- Frações que representam números inteiros não devem ser geradas.
- Frações negativas não devem ser geradas.
- Números mistos não devem ser gerados nem aceitos nesta versão.
- Toda fração usada como resposta ou como alternativa de comparação deve estar na forma irredutível. Frações do enunciado podem não estar irredutíveis, como em `3/4 = 9/12`.
- Em `GER-FRA-001`, a quantidade deve ser múltipla do denominador e o resultado deve ser inteiro.
- Em `GER-FRA-002` com `tipo = "simplificar"`, `forma_esperada` deve ser `"irredutivel"`.
- Em `GER-FRA-002` com `tipo = "completar"`, a fração de referência deve ser irredutível e o multiplicador deve ser maior ou igual a 2.
- Em `GER-FRA-003`, as quatro frações devem ter valores distintos; não pode haver empates nem equivalências.
- Em `GER-FRA-003`, a resposta deve ser exatamente uma das frações apresentadas.
- Comparações devem usar produtos cruzados com inteiros; não usar ponto flutuante para decidir a resposta.

---

## 8. Contrato de saída dos geradores

Cada gerador deverá produzir uma instância estruturada de exercício compatível com a tabela abaixo. A estrutura definitiva poderá ser adaptada durante a implementação do motor, mas estes campos são o mínimo esperado.

| Campo              | Tipo             | Obrigatório | Descrição                                                                                           |
| ------------------ | ---------------- | ----------- | --------------------------------------------------------------------------------------------------- |
| `exercise_id`      | string           | sim         | Identificador único da instância.                                                                   |
| `generator_id`     | string           | sim         | Identificador do gerador (`GER-FRA-00x`).                                                           |
| `skill_id`         | string           | sim         | Habilidade principal exercitada (`rel.fracoes`).                                                    |
| `challenge_type`   | string           | sim         | Tipo de desafio; nesta versão, `conta_direta`.                                                      |
| `level`            | string           | sim         | Nível nominal solicitado (`inicial` a `superior`).                                                  |
| `parameters`       | objeto           | sim         | Parâmetros efetivamente usados na geração, incluindo `forma_esperada` quando a resposta for fração. |
| `difficulty`       | objeto           | sim         | `level`, `dimensions` e `score` conforme a seção 5.                                                 |
| `statement`        | string           | sim         | Enunciado apresentado ao jogador.                                                                   |
| `answer_type`      | string           | sim         | `integer` ou `fraction` nesta versão.                                                               |
| `expected_answer`  | número ou string | sim         | Resposta correta; string `"a/b"` quando `answer_type = "fraction"`.                                 |
| `accepted_answers` | lista            | não         | Outras respostas equivalentes aceitas; normalmente vazia para `fraction`.                           |
| `distractors`      | lista            | sim         | Alternativas erradas plausíveis.                                                                    |
| `explanation`      | string           | sim         | Estratégia de resolução.                                                                            |
| `seed`             | inteiro          | sim         | Semente usada na geração.                                                                           |
| `metadata`         | objeto           | não         | Dados auxiliares, como `sequence_index`.                                                            |

### Exemplo de instância

```json
{
	"exercise_id": "ex_7a1c9e",
	"generator_id": "GER-FRA-002",
	"skill_id": "rel.fracoes",
	"challenge_type": "conta_direta",
	"level": "intermediario",
	"parameters": {
		"tipo": "simplificar",
		"numerador_origem": 18,
		"denominador_origem": 24,
		"fator_comum": 6,
		"numerador_simplificado": 3,
		"denominador_simplificado": 4,
		"forma_esperada": "irredutivel",
		"max_denominador": 50
	},
	"difficulty": {
		"level": "intermediario",
		"dimensions": {
			"magnitude": 2,
			"estrutura": 3,
			"etapas": 2,
			"reagrupamento": 2,
			"familiaridade": 2,
			"flexibilidade": 2,
			"dependencias": 2
		},
		"score": 2
	},
	"statement": "Simplifique a fração 18/24.",
	"answer_type": "fraction",
	"expected_answer": "3/4",
	"accepted_answers": [],
	"distractors": ["3/24", "18/4", "4/3"],
	"explanation": "18 e 24 têm fator comum 6: 18 ÷ 6 = 3 e 24 ÷ 6 = 4. Logo, 18/24 = 3/4.",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

O exemplo acima é ilustrativo. O motor pode acrescentar campos, desde que preserve os existentes e mantenha a compatibilidade das versões anteriores.

---

## 9. Evolução prevista

Os geradores desta especificação cobrem a base da habilidade **Frações**. Versões futuras podem acrescentar:

- **Números mistos:** representar `7/4` como `1 3/4` e vice-versa.
- **Reta numérica:** localizar frações e comparar posições.
- **Fração de um conjunto:** calcular a fração de um grupo discreto.
- **Equivalência por identificação:** escolher, entre alternativas, a fração equivalente a uma dada fração.
- **Ordenação:** ordenar três ou mais frações.
- **Operações com frações:** adição, subtração, multiplicação e divisão, com denominadores iguais e diferentes.
- **Integração com decimais e porcentagens:** conversão e comparação entre representações.
- **Probabilidade básica:** usar frações para representar chances.

Essas extensões devem reutilizar o contrato de saída, o modelo de dificuldade e o contrato de semente definidos neste documento, acrescentando novos `generator_id` e novas regras específicas.
