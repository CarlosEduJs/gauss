# Gauss — Especificação dos Geradores de Raciocínio Matemático

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da área de **Raciocínio matemático**, cobrindo suas cinco habilidades canônicas: **Sequências numéricas**, **Regularidades**, **Termos desconhecidos**, **Igualdades e desigualdades** e **Relações entre operações**.

O propósito dessa área é desenvolver a capacidade de identificar padrões, estabelecer relações estruturais e deduzir valores a partir de propriedades numéricas, estimulando:

- identificação de leis de formação aditivas, multiplicativas, de segunda ordem e alternadas em sequências;
- reconhecimento de regularidades entre pares de entrada e saída;
- determinação de valores desconhecidos usando operações inversas e equilíbrio de igualdades;
- comparação de expressões sem depender exclusivamente de cálculo bruto, usando compensação e invariância;
- uso de propriedades das operações (inversão, comutatividade, associatividade e distributividade) para deduzir novos resultados a partir de fatos conhecidos.

Os exercícios devem priorizar a percepção de estrutura e padrões, e não a execução mecânica de contas longas.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem exercícios com `challenge_type = "conta_direta"`, utilizando apenas números inteiros (não negativos nesta versão) e resultados exatos. Expressões algébricas simbólicas com múltiplas variáveis, números negativos, sequências fracionárias e desafios do tipo quebra-cabeça pertencem a especificações próprias.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores de raciocínio matemático. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                 | skill_id                         |
| ----------- | -------------------------- | -------------------------------- |
| GER-RAC-001 | Sequências numéricas       | `rac.sequencias-numericas`       |
| GER-RAC-002 | Regularidades              | `rac.regularidades`              |
| GER-RAC-003 | Termos desconhecidos       | `rac.termos-desconhecidos`       |
| GER-RAC-004 | Igualdades e desigualdades | `rac.igualdades-e-desigualdades` |
| GER-RAC-005 | Relações entre operações   | `rac.relacoes-entre-operacoes`   |

Os cinco geradores correspondem às cinco habilidades da área de **Raciocínio matemático** definidas em `docs/habilidades.md` e relacionadas em `docs/pre-requisitos-e-relacoes.md`.

O `skill_id` segue o padrão `rac.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                                                                     |
| --------------- | ------ | ------------------------------------------------------------------------------------------------------------------------- |
| `inicial`       | 1      | Padrões aditivos simples, incógnitas de 1 passo, comparações diretas e inversões básicas.                                 |
| `basico`        | 2      | Subtração em sequências, regras multiplicativas simples, compensações fáceis em igualdades.                               |
| `intermediario` | 3      | Padrões multiplicativos e compostos (`×a + b`), incógnitas em duas operações, relações distributivas simples.             |
| `avancado`      | 4      | Padrões de segunda ordem e alternados, equilíbrio de expressões sem cálculo completo, dedução por múltiplos passos.       |
| `superior`      | 5      | Sequências mistas complexas, regras não óbvias em tabelas, comparações sutis e generalização de propriedades operatórias. |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| `conta_direta` | O jogador responde diretamente o termo ausente, o próximo valor, o símbolo relacional ou o resultado deduzido. |

**Tipos de resposta:**

| answer_type         | expected_answer                        | accepted_answers   |
| ------------------- | -------------------------------------- | ------------------ |
| `integer`           | Número inteiro não negativo.           | Normalmente vazio. |
| `comparison_symbol` | Um dos símbolos `"<"`, `">"` ou `"="`. | Normalmente vazio. |

Ambos os tipos já pertencem ao contrato compartilhado dos geradores. Nenhum novo `answer_type` é necessário nesta versão.

### 2.4. Normalização de respostas

A normalização segue as regras já estabelecidas no motor:

#### Respostas inteiras (`integer`)

- Aceitar inteiros não negativos com ou sem separador de milhar válido e sinal `+` opcional.
- Remover espaços nas extremidades.
- Rejeitar decimais, frações, sinais negativos e caracteres não numéricos.

#### Respostas de símbolo de comparação (`comparison_symbol`)

- Remover espaços nas extremidades.
- Aceitar exclusivamente `"<"`, `">"` e `"="`.
- Rejeitar qualquer outro texto ou símbolo (`"<="`, `">="`, `"!="`, letras, números).

### 2.5. Termos e formatos

| Termo                   | Definição                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Lei de formação         | Regra que determina cada termo de uma sequência ou o valor de saída a partir da entrada.                                       |
| Passo constante         | Diferença ou razão fixa entre termos consecutivos (progressão aritmética ou geométrica).                                       |
| Padrão de segunda ordem | Sequência cujas diferenças entre termos consecutivos formam uma progressão aritmética (ex.: `+2, +4, +6, +8`).                 |
| Padrão alternado        | Sequência que alterna duas regras ou duas subsequências intercaladas.                                                          |
| Incógnita (`?` ou `x`)  | Termo desconhecido a ser determinado em uma igualdade.                                                                         |
| Invariância             | Propriedade pela qual duas expressões permanecem iguais após transformações compensatórias (ex.: `(a + k) + (b − k) = a + b`). |

Nesta versão:

- todos os termos, entradas, saídas e resultados são inteiros não negativos;
- não são gerados números negativos em nenhuma etapa intermediária ou final;
- toda sequência exibe termos suficientes para tornar o padrão **inequívoco** (mínimo de 4 termos visíveis antes ou ao redor da lacuna).

### 2.6. Fronteiras entre geradores

Para evitar sobreposição entre as habilidades da área e com as demais áreas do Gauss:

- **Sequências numéricas (`GER-RAC-001`):** foco em descobrir um termo ausente (no final ou no meio) em uma sequência linear ordenada.
- **Regularidades (`GER-RAC-002`):** foco em identificar a saída correspondente a uma nova entrada a partir de pares `(entrada → saída)` que seguem uma regra recorrente.
- **Termos desconhecidos (`GER-RAC-003`):** foco em resolver igualdades com incógnita (`? + b = c`, `a × ? + b = c`). Distingue-se de `GER-PRO-001` porque aqui não há proporção entre duas razões (`a:b = c:d`).
- **Igualdades e desigualdades (`GER-RAC-004`):** foco em comparar duas expressões numéricas com `<`, `>` ou `=`, desenhadas para permitir dedução estrutural sem cálculo longo.
- **Relações entre operações (`GER-RAC-005`):** foco em deduzir um resultado a partir de uma igualdade conhecida usando propriedades (inversão, distributividade, compensação entre fatores), diferenciando-se de `GER-ARI-006` (compensação como técnica de conta direta) e `GER-ARI-007` (cálculo direto de expressão combinada).

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                    |
| ---------------- | ------------------------------------------------------------ |
| ID               | Identificador único do gerador (`GER-RAC-00x`).              |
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

---

## 4. Geradores

Nas tabelas de faixas, os valores indicam os limites permitidos para o nível nominal. O gerador deve sortear apenas combinações que satisfaçam **todas** as restrições ao mesmo tempo. Quando uma combinação violar alguma restrição, ela deve ser rejeitada e a geração deve retentar até `max_attempts` (padrão 100).

## 4.1. GER-RAC-001 — Sequências numéricas

**Habilidade:** Sequências numéricas (`rac.sequencias-numericas`).

**Objetivo:** desenvolver a capacidade de identificar padrões de variação entre termos consecutivos e determinar um termo ausente na sequência.

### Estratégias estimuladas

- Calcular as diferenças entre termos consecutivos.
- Verificar se o passo é aditivo constante, subtrativo constante ou multiplicativo constante.
- Identificar diferenças crescentes (padrão de segunda ordem).
- Separar posições pares e ímpares em sequências alternadas.

### Parâmetros de geração

| Parâmetro       | Tipo    | Descrição                                                                  |
| --------------- | ------- | -------------------------------------------------------------------------- |
| `tipo_padrao`   | enum    | `aditiva`, `subtrativa`, `multiplicativa`, `segunda_ordem` ou `alternada`. |
| `termos`        | lista   | Sequência completa gerada (5 ou 6 termos inteiros não negativos).          |
| `indice_lacuna` | inteiro | Índice do termo oculto (último termo ou termo interno).                    |
| `termo_inicial` | inteiro | Primeiro termo da sequência.                                               |
| `passo`         | inteiro | Razão/passo principal da regra.                                            |
| `resultado`     | inteiro | Valor do termo oculto.                                                     |
| `max_termo`     | inteiro | Limite superior dos termos no nível.                                       |

### Faixas por nível

| Nível           | tipos de padrão                                | qtd. termos | posição da lacuna   | passo / fator                   | termo máx. |
| --------------- | ---------------------------------------------- | ----------- | ------------------- | ------------------------------- | ---------- |
| `inicial`       | `aditiva`                                      | `5`         | último              | `+2` a `+10`                    | `60`       |
| `basico`        | `aditiva`, `subtrativa`                        | `5`         | último ou penúltimo | `±2` a `±15`                    | `150`      |
| `intermediario` | `aditiva`, `subtrativa`, `multiplicativa`      | `5–6`       | último ou interno   | `±3` a `±25`; `×2` a `×4`       | `500`      |
| `avancado`      | `multiplicativa`, `segunda_ordem`, `alternada` | `6`         | último ou interno   | `×2` a `×5`; delta `+1` a `+6`  | `2.000`    |
| `superior`      | `segunda_ordem`, `alternada`, `multiplicativa` | `6`         | interno ou último   | delta `+2` a `+12`; `×2` a `×6` | `10.000`   |

Observações:

- Todos os termos devem ser inteiros estritamente positivos (ou `>= 0` em subtrativas).
- Em `alternada`, os índices pares seguem uma regra aditiva/subtrativa e os ímpares seguem outra distinta, garantindo que o padrão seja claro com 6 termos (3 de cada subsequência).
- Em `segunda_ordem`, o termo `i + 1` soma `passo_inicial + i × delta` (ex.: `+2, +4, +6, +8...`).

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo_padrao` entre os permitidos no nível.
3. Sortear `termo_inicial` e `passo` (e `delta` ou segundo passo quando aplicável).
4. Construir os `N` termos da sequência.
5. Verificar se todos os termos são não negativos e `<= max_termo`, e se os termos não são constantes.
6. Sortear `indice_lacuna` conforme o nível (nunca o primeiro termo em `inicial`/`basico`).
7. Montar o enunciado com `?` na lacuna, a resposta inteira e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- A sequência deve ter 5 ou 6 termos inteiros não negativos `<= max_termo`.
- `resultado` deve ser igual a `termos[indice_lacuna]`.
- `answer_type` deve ser `"integer"`.
- A explicação deve descrever a regra encontrada e conter o `resultado`.

### Distratores

- Aplicar o passo sobre o termo errado (ex.: `resultado + passo` ou `resultado - passo`).
- Repetir a última diferença sem atualizar em `segunda_ordem`.
- Confundir os dois ramos em `alternada`.
- Somar em vez de multiplicar em `multiplicativa` (ou usar `resultado ± 1`, `± 2`).

### Explicação (template)

> Observando os termos, a sequência segue o padrão `{descricao_regra}`. Aplicando essa regra na posição ausente, obtemos `{resultado}`.

### Exemplos por nível

- **Inicial:** `4, 9, 14, 19, ?` → `24` (soma `5`).
- **Básico:** `85, 73, 61, ?, 37` → `49` (subtrai `12`).
- **Intermediário:** `3, 9, 27, 81, ?` → `243` (multiplica por `3`).
- **Avançado:** `2, 5, 11, 20, 32, ?` → `47` (diferenças `+3, +6, +9, +12, +15`).
- **Superior:** `10, 40, 15, 36, 20, ?` → `32` (alterna `+5` nos ímpares e `−4` nos pares).

---

## 4.2. GER-RAC-002 — Regularidades

**Habilidade:** Regularidades (`rac.regularidades`).

**Objetivo:** desenvolver a capacidade de reconhecer uma regra recorrente entre pares de valores `(entrada → saída)` e aplicá-la para prever uma nova saída.

### Estratégias estimuladas

- Testar uma hipótese de regra no primeiro par e validá-la nos demais pares.
- Perceber relações multiplicativas combinadas com deslocamento aditivo (`×a + b` ou `×a − b`).
- Verificar a variação da saída quando a entrada aumenta em 1 unidade.

### Parâmetros de geração

| Parâmetro       | Tipo    | Descrição                                                                                      |
| --------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `tipo_regra`    | enum    | `soma_constante`, `multiplicacao_simples`, `afim_soma`, `afim_subtracao` ou `quadrado_mais_k`. |
| `multiplicador` | inteiro | Coeficiente multiplicativo `a` (1 quando `soma_constante`).                                    |
| `deslocamento`  | inteiro | Termo aditivo/subtrativo `b`.                                                                  |
| `entradas`      | lista   | 3 ou 4 valores de entrada dos exemplos + `entrada_alvo`.                                       |
| `saidas`        | lista   | Saídas correspondentes aos exemplos.                                                           |
| `entrada_alvo`  | inteiro | Nova entrada perguntada no enunciado.                                                          |
| `resultado`     | inteiro | Saída esperada para `entrada_alvo`.                                                            |
| `max_saida`     | inteiro | Limite superior das saídas no nível.                                                           |

### Faixas por nível

| Nível           | tipos de regra                                   | qtd. exemplos | entrada | multiplicador `a` | deslocamento `b` | saída máx. |
| --------------- | ------------------------------------------------ | ------------- | ------- | ----------------- | ---------------- | ---------- |
| `inicial`       | `soma_constante`, `multiplicacao_simples`        | `3`           | `1–10`  | `1–4`             | `2–10`           | `50`       |
| `basico`        | `multiplicacao_simples`, `afim_soma`             | `3`           | `2–12`  | `2–5`             | `1–10`           | `100`      |
| `intermediario` | `afim_soma`, `afim_subtracao`                    | `3`           | `2–15`  | `2–6`             | `1–15`           | `150`      |
| `avancado`      | `afim_soma`, `afim_subtracao`, `quadrado_mais_k` | `3–4`         | `3–20`  | `2–9`             | `1–20`           | `400`      |
| `superior`      | `afim_soma`, `afim_subtracao`, `quadrado_mais_k` | `4`           | `4–25`  | `3–12`            | `2–30`           | `1.000`    |

Observações:

- Os exemplos devem ter entradas distintas e ordenadas de forma crescente (ex.: `2 → 7`, `4 → 13`, `5 → 16`, `7 → ?`), evitando apenas entradas consecutivas triviais a partir de `intermediario`.
- Todas as saídas devem ser inteiros positivos `<= max_saida`.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo_regra` entre os permitidos no nível.
3. Sortear `multiplicador` e `deslocamento` válidos.
4. Sortear as entradas de exemplo distintas (e `entrada_alvo` distinta das anteriores).
5. Calcular todas as saídas pela regra e verificar `1 <= saida <= max_saida`.
6. Montar o enunciado apresentando os pares e perguntando a saída de `entrada_alvo`.
7. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Todas as entradas devem ser distintas e positivas.
- Todas as saídas devem seguir exatamente a regra definida e ser `<= max_saida`.
- `answer_type` deve ser `"integer"`.
- A explicação deve explicitar a regra `(entrada → saída)` e conter o `resultado`.

### Distratores

- Aplicar apenas a multiplicação sem o deslocamento (`a × entrada_alvo`).
- Inverter o sinal do deslocamento (`a × entrada_alvo − b` no lugar de `+ b`).
- Usar a regra aditiva simples observada no último exemplo (`saida_anterior + delta`).
- Aplicar `(entrada_alvo ± 1)` na regra.

### Explicação (template)

> Em cada par, a saída segue a regra `{descricao_regra}`. Aplicando à entrada `{entrada_alvo}`, obtemos `{calculo} = {resultado}`.

### Exemplos por nível

- **Inicial:** `2 → 6`, `4 → 12`, `5 → 15`, `7 → ?` → `21` (multiplica por `3`).
- **Básico:** `2 → 5`, `4 → 9`, `6 → 13`, `9 → ?` → `19` (`× 2 + 1`).
- **Intermediário:** `3 → 8`, `5 → 14`, `7 → 20`, `10 → ?` → `29` (`× 3 − 1`).
- **Avançado:** `3 → 11`, `5 → 27`, `6 → 38`, `8 → ?` → `66` (`n² + 2`).
- **Superior:** `4 → 21`, `7 → 42`, `9 → 56`, `12 → 77`, `15 → ?` → `98` (`× 7 − 7`).

---

## 4.3. GER-RAC-003 — Termos desconhecidos

**Habilidade:** Termos desconhecidos (`rac.termos-desconhecidos`).

**Objetivo:** desenvolver a capacidade de determinar o valor ausente em igualdades aritméticas simples ou de dois passos usando operações inversas.

### Estratégias estimuladas

- Usar a operação inversa para isolar o termo desconhecido (subtração para adição, divisão para multiplicação e vice-versa).
- Desfazer operações na ordem inversa da prioridade em expressões de dois passos (`a × ? + b = c`).
- Conferir o resultado substituindo o valor encontrado na igualdade original.

### Parâmetros de geração

| Parâmetro   | Tipo    | Descrição                                                                                  |
| ----------- | ------- | ------------------------------------------------------------------------------------------ |
| `estrutura` | enum    | `a_mais_x`, `a_menos_x`, `x_menos_a`, `a_vezes_x`, `x_div_a`, `ax_mais_b` ou `ax_menos_b`. |
| `a`         | inteiro | Primeiro operando ou coeficiente.                                                          |
| `b`         | inteiro | Segundo termo ou termo independente.                                                       |
| `c`         | inteiro | Resultado do lado direito da igualdade.                                                    |
| `resultado` | inteiro | Valor da incógnita `x`.                                                                    |
| `max_valor` | inteiro | Limite superior de qualquer número na igualdade.                                           |

### Faixas por nível

| Nível           | estruturas                                      | `x` (resultado) | operando / coeficiente | valor máx. |
| --------------- | ----------------------------------------------- | --------------- | ---------------------- | ---------- |
| `inicial`       | `a_mais_x`, `a_menos_x`, `x_menos_a`            | `2–20`          | `2–25`                 | `45`       |
| `basico`        | `a_mais_x`, `a_menos_x`, `a_vezes_x`, `x_div_a` | `2–25`          | `2–12`                 | `120`      |
| `intermediario` | `a_vezes_x`, `x_div_a`, `ax_mais_b`             | `3–30`          | `2–15`                 | `300`      |
| `avancado`      | `ax_mais_b`, `ax_menos_b`, `x_div_a`            | `4–50`          | `3–20`                 | `800`      |
| `superior`      | `ax_mais_b`, `ax_menos_b`                       | `5–100`         | `4–30`                 | `2.000`    |

Observações:

- Todos os termos (`a`, `b`, `c`, `resultado`) devem ser inteiros positivos `<= max_valor`.
- Em `x_div_a`, `x` é gerado como `a × quociente` para garantir divisão exata.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `estrutura` entre as permitidas no nível.
3. Sortear `resultado` (`x`) e os operandos `a`, `b` dentro das faixas.
4. Calcular `c` conforme a estrutura (ex.: `c = a × x + b`), verificando `1 <= c <= max_valor`.
5. Montar a equação no enunciado com `?` no lugar de `x`.
6. Construir distratores baseados em erros de operação inversa.
7. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- A igualdade substituindo `?` por `resultado` deve ser exatamente verdadeira.
- Todos os números exibidos e o `resultado` devem ser inteiros positivos `<= max_valor`.
- `answer_type` deve ser `"integer"`.
- A explicação deve mostrar o uso da operação inversa e conter o `resultado`.

### Distratores

- Aplicar a operação direta no lugar da inversa (ex.: em `? + 18 = 45`, responder `45 + 18 = 63`).
- Errar a ordem em dois passos (ex.: em `3 × ? + 5 = 26`, somar `5` em vez de subtrair antes de dividir).
- Inverter dividendo e divisor ou responder `resultado ± 1`, `resultado ± a`.

### Explicação (template)

> Aplicando a operação inversa na igualdade `{equacao}`, temos `{passo_inverso} = {resultado}`.

### Exemplos por nível

- **Inicial:** `? + 14 = 31` → `17`.
- **Básico:** `7 × ? = 84` → `12`.
- **Intermediário:** `4 × ? + 7 = 55` → `12`.
- **Avançado:** `9 × ? − 15 = 192` → `23`.
- **Superior:** `18 × ? + 42 = 978` → `52`.

---

## 4.4. GER-RAC-004 — Igualdades e desigualdades

**Habilidade:** Igualdades e desigualdades (`rac.igualdades-e-desigualdades`).

**Objetivo:** desenvolver a capacidade de comparar duas expressões numéricas usando `<`, `>` ou `=`, explorando invariância, compensação e monotonicidade das operações sem calcular tudo mecanicamente.

### Estratégias estimuladas

- Reconhecer compensação aditiva (`(a + k) + (b − k) = a + b`).
- Reconhecer compensação subtrativa (`(a + k) − (b + k) = a − b`).
- Comparar parcelas ou fatores mantendo um termo em comum (`a × b` vs `a × (b + 1)`).
- Usar fatoração/dobro e metade (`2 × a × b = a × (2 × b)`).

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                                                   |
| -------------------- | ------- | --------------------------------------------------------------------------- |
| `tipo_relacao`       | enum    | `soma_compensada`, `subtracao_compensada`, `fator_comum` ou `dobro_metade`. |
| `expressao_esquerda` | string  | Expressão do lado esquerdo.                                                 |
| `expressao_direita`  | string  | Expressão do lado direito.                                                  |
| `valor_esquerda`     | inteiro | Valor exato da expressão esquerda.                                          |
| `valor_direita`      | inteiro | Valor exato da expressão direita.                                           |
| `relacao`            | enum    | `"<"`, `">"` ou `"="`.                                                      |
| `max_valor`          | inteiro | Limite superior dos operandos e valores no nível.                           |

### Faixas por nível

| Nível           | tipos de relação                                         | probabilidade de `=` | operandos | valor máx. |
| --------------- | -------------------------------------------------------- | -------------------- | --------- | ---------- |
| `inicial`       | `soma_compensada`, `fator_comum`                         | `~33%`               | `2–30`    | `60`       |
| `basico`        | `soma_compensada`, `subtracao_compensada`, `fator_comum` | `~33%`               | `5–80`    | `180`      |
| `intermediario` | todos                                                    | `~33%`               | `10–150`  | `500`      |
| `avancado`      | todos                                                    | `~33%`               | `15–400`  | `2.000`    |
| `superior`      | todos                                                    | `~33%`               | `25–999`  | `10.000`   |

Observações:

- As expressões dos dois lados nunca podem ser idênticas nem apenas comutadas trivialmente (`a + b` vs `b + a`).
- Quando `relacao !== "="`, a diferença entre `valor_esquerda` e `valor_direita` deve ser pequena (1 a 10), evitando comparações óbvias por ordem de grandeza.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo_relacao` e o alvo desejado (`"<"`, `">"` ou `"="`).
3. Construir o par de expressões segundo o tipo (aplicando ajuste nulo para `=` ou pequeno deslocamento para `<`/`>`).
4. Calcular `valor_esquerda` e `valor_direita` exatamente e verificar que ambos são `>= 1` e `<= max_valor`.
5. Confirmar que `expressao_esquerda !== expressao_direita`.
6. Definir os outros dois símbolos como distratores.
7. Montar o enunciado, a resposta e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- `relacao` deve corresponder exatamente à comparação entre `valor_esquerda` e `valor_direita`.
- `answer_type` deve ser `"comparison_symbol"`.
- `distractors` deve conter exatamente os outros dois símbolos de `["<", ">", "="]`.
- A explicação deve destacar a relação estrutural entre as duas expressões e conter o símbolo correto.

### Distratores

- Os dois símbolos relacionais que não correspondem à relação correta.

### Explicação (template)

> Comparando as estruturas: `{expressao_esquerda}` vale `{valor_esquerda}` e `{expressao_direita}` vale `{valor_direita}` (`{justificativa_estrutural}`). Portanto, `{expressao_esquerda} {relacao} {expressao_direita}`.

### Exemplos por nível

- **Inicial:** `14 + 9 [?] 15 + 8` → `=`.
- **Básico:** `45 − 18 [?] 45 − 20` → `>`.
- **Intermediário:** `16 × 12 [?] 8 × 24` → `=`.
- **Avançado:** `148 + 75 [?] 150 + 72` → `>`.
- **Superior:** `36 × 25 [?] 18 × 51` → `<`.

---

## 4.5. GER-RAC-005 — Relações entre operações

**Habilidade:** Relações entre operações (`rac.relacoes-entre-operacoes`).

**Objetivo:** desenvolver a capacidade de deduzir um resultado a partir de uma igualdade numérica fornecida, utilizando inversão de operações, distributividade ou variação de um termo.

### Estratégias estimuladas

- Usar a relação inversa entre adição/subtração e multiplicação/divisão.
- Usar a propriedade distributiva para ajustar um fator em `±1` ou `±k` (`a × (b + 1) = a × b + a`).
- Reaproveitar um produto conhecido ao dobrar um fator e dividir o outro pela metade.
- Deduzir `(a + k) − b` ou `a + (b + k)` a partir de `a + b` ou `a − b`.

### Parâmetros de geração

| Parâmetro        | Tipo    | Descrição                                                                                      |
| ---------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `tipo_relacao`   | enum    | `inversa_adicao`, `inversa_multiplicacao`, `fator_mais_um`, `fator_menos_um` ou `ajuste_soma`. |
| `a`              | inteiro | Primeiro operando da igualdade base.                                                           |
| `b`              | inteiro | Segundo operando da igualdade base.                                                            |
| `base_resultado` | inteiro | Resultado da igualdade fornecida no enunciado.                                                 |
| `resultado`      | inteiro | Valor deduzido perguntado ao jogador.                                                          |
| `max_resultado`  | inteiro | Limite superior dos resultados no nível.                                                       |

### Faixas por nível

| Nível           | tipos de relação                                           | `a`, `b` | resultado máx. |
| --------------- | ---------------------------------------------------------- | -------- | -------------- |
| `inicial`       | `inversa_adicao`, `ajuste_soma`                            | `3–25`   | `60`           |
| `basico`        | `inversa_adicao`, `inversa_multiplicacao`, `ajuste_soma`   | `4–30`   | `200`          |
| `intermediario` | `inversa_multiplicacao`, `fator_mais_um`, `fator_menos_um` | `6–40`   | `800`          |
| `avancado`      | `fator_mais_um`, `fator_menos_um`, `ajuste_soma`           | `12–80`  | `3.000`        |
| `superior`      | `fator_mais_um`, `fator_menos_um`, `inversa_multiplicacao` | `15–150` | `10.000`       |

Observações:

- Nos níveis `intermediario` a `superior`, os fatores devem ser grandes o suficiente para que deduzir a partir da igualdade dada seja visivelmente mais rápido do que recalcular do zero.
- Todos os valores devem ser inteiros estritamente positivos.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo_relacao` entre os permitidos no nível.
3. Sortear `a` e `b` dentro das faixas, garantindo `a !== b` e `base_resultado <= max_resultado`.
4. Calcular `resultado` pela relação operatória escolhida e verificar `1 <= resultado <= max_resultado`.
5. Montar o enunciado no formato `"Sabendo que {igualdade_base}, quanto é {expressao_derivada}?"`.
6. Gerar distratores baseados em erros conceituais (somar `1` ao resultado em vez de somar `a` em `a × (b + 1)`, inverter operação errada, etc.).
7. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- A igualdade base e a expressão derivada devem ser matematicamente exatas.
- `answer_type` deve ser `"integer"`.
- A explicação deve mostrar como `resultado` é obtido diretamente de `base_resultado`.

### Distratores

- Em `fator_mais_um` (`a × (b + 1)`): responder `base_resultado + 1` ou `base_resultado + b` no lugar de `base_resultado + a`.
- Em `fator_menos_um` (`a × (b − 1)`): responder `base_resultado − 1` ou `base_resultado − b`.
- Em `inversa_multiplicacao`: responder `a` no lugar de `b` (quando a divisão for por `a`), ou `base_resultado ÷ ...` errado.
- Em `ajuste_soma`: aplicar o ajuste com o sinal trocado.

### Explicação (template)

> Como `{igualdade_base}`, podemos usar essa relação diretamente: `{passo_deducao} = {resultado}`.

### Exemplos por nível

- **Inicial:** sabendo que `14 + 9 = 23`, quanto é `23 − 9`? → `14`.
- **Básico:** sabendo que `12 × 8 = 96`, quanto é `96 ÷ 8`? → `12`.
- **Intermediário:** sabendo que `18 × 15 = 270`, quanto é `18 × 16`? → `288`.
- **Avançado:** sabendo que `37 × 24 = 888`, quanto é `37 × 23`? → `851`.
- **Superior:** sabendo que `64 × 45 = 2.880`, quanto é `64 × 46`? → `2.944`.

---

## 5. Dificuldade

A dificuldade efetiva de cada exercício é calculada pelas mesmas sete dimensões dos demais geradores:

| Dimensão        | Descrição                                                                                         |
| --------------- | ------------------------------------------------------------------------------------------------- |
| `magnitude`     | Tamanho dos números envolvidos na sequência, igualdade ou expressão.                              |
| `estrutura`     | Complexidade do padrão ou da relação (1 passo, 2 passos, segunda ordem, alternada, distributiva). |
| `etapas`        | Quantidade de inferências ou operações necessárias para chegar à resposta.                        |
| `reagrupamento` | Presença de passagens de dezena/centena ou multiplicações/divisões de dois dígitos.               |
| `familiaridade` | Quão comum é o padrão ou propriedade no nível.                                                    |
| `flexibilidade` | Necessidade de reconhecer uma estratégia estrutural em vez de calcular mecanicamente.             |
| `dependencias`  | Conhecimentos prévios exigidos (adição/subtração, multiplicação/divisão, prioridades).            |

### Cálculo do índice composto

```
score = clamp(round(Σ peso_i × d_i), 1, 5)
```

Com os pesos padrão (`0,20`, `0,20`, `0,15`, `0,15`, `0,10`, `0,10`, `0,10`).

---

## 6. Semente e reprodutibilidade

Segue exatamente o mesmo contrato determinístico (`hash32(seed_base, generator_id, sequence_index)` + PRNG determinístico, sem `Math.random`, sem estado externo, aritmética inteira exata).

---

## 7. Regras gerais de geração e validação

Aplicam-se todas as 12 regras gerais de geração e validação, mais:

- Todos os termos, entradas, saídas e resultados devem ser inteiros não negativos.
- Em `GER-RAC-001`, a sequência deve ter pelo menos 4 termos visíveis e padrão inequívoco.
- Em `GER-RAC-002`, todas as entradas de exemplo e a entrada alvo devem ser distintas.
- Em `GER-RAC-003`, a substituição da incógnita pelo resultado deve satisfazer exatamente a igualdade.
- Em `GER-RAC-004`, as duas expressões nunca podem ser idênticas e o símbolo deve refletir a comparação exata.
- Em `GER-RAC-005`, a relação fornecida deve permitir dedução direta do resultado.

---

## 8. Contrato de saída dos geradores

| Campo              | Tipo             | Obrigatório | Descrição                                                                                                                                        |
| ------------------ | ---------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `exercise_id`      | string           | sim         | Identificador único da instância.                                                                                                                |
| `generator_id`     | string           | sim         | `GER-RAC-001` a `GER-RAC-005`.                                                                                                                   |
| `skill_id`         | string           | sim         | `rac.sequencias-numericas`, `rac.regularidades`, `rac.termos-desconhecidos`, `rac.igualdades-e-desigualdades` ou `rac.relacoes-entre-operacoes`. |
| `challenge_type`   | string           | sim         | `conta_direta` nesta versão.                                                                                                                     |
| `level`            | string           | sim         | `inicial` a `superior`.                                                                                                                          |
| `parameters`       | objeto           | sim         | Parâmetros efetivamente usados na geração.                                                                                                       |
| `difficulty`       | objeto           | sim         | `level`, `dimensions` e `score`.                                                                                                                 |
| `statement`        | string           | sim         | Enunciado em português do Brasil.                                                                                                                |
| `answer_type`      | string           | sim         | `integer` ou `comparison_symbol`.                                                                                                                |
| `expected_answer`  | número ou string | sim         | Inteiro ou `"<"`, `">"`, `"="`.                                                                                                                  |
| `accepted_answers` | lista            | não         | Normalmente vazia.                                                                                                                               |
| `distractors`      | lista            | sim         | Alternativas erradas plausíveis.                                                                                                                 |
| `explanation`      | string           | sim         | Estratégia de resolução.                                                                                                                         |
| `seed`             | inteiro          | sim         | Semente usada na geração.                                                                                                                        |
| `metadata`         | objeto           | não         | Dados auxiliares, como `sequence_index`.                                                                                                         |

### Exemplo de instância

```json
{
	"exercise_id": "ex_rac5a9b1",
	"generator_id": "GER-RAC-005",
	"skill_id": "rac.relacoes-entre-operacoes",
	"challenge_type": "conta_direta",
	"level": "intermediario",
	"parameters": {
		"tipo_relacao": "fator_mais_um",
		"a": 18,
		"b": 15,
		"base_resultado": 270,
		"resultado": 288,
		"max_resultado": 800
	},
	"difficulty": {
		"level": "intermediario",
		"dimensions": {
			"magnitude": 3,
			"estrutura": 3,
			"etapas": 2,
			"reagrupamento": 2,
			"familiaridade": 3,
			"flexibilidade": 4,
			"dependencias": 3
		},
		"score": 3
	},
	"statement": "Sabendo que 18 × 15 = 270, quanto é 18 × 16?",
	"answer_type": "integer",
	"expected_answer": 288,
	"accepted_answers": [],
	"distractors": [271, 285, 306],
	"explanation": "Como 18 × 15 = 270, podemos usar essa relação diretamente: 270 + 18 = 288.",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

---

## 9. Evolução prevista

- **Sequências de Fibonacci generalizadas e geométricas mistas.**
- **Expressões com duas ocorrências da incógnita (`2 × x + 5 = x + 14`).**
- **Desafios dedicados do tipo `sequencia` e `quebra_cabeca`.**
- **Números negativos em sequências decrescentes e igualdades.**
