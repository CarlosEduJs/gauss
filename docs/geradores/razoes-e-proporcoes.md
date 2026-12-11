# Gauss — Especificação dos Geradores de Razões e Proporções

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios das habilidades **Razões** e **Proporções**, da área de **Relações numéricas**.

O propósito dessas habilidades é desenvolver a compreensão de relações multiplicativas entre grandezas e da equivalência entre razões, estimulando:

- interpretação de uma razão como comparação multiplicativa entre duas quantidades (`a:b`);
- simplificação de razões por divisão pelo máximo divisor comum;
- distinção entre relação parte-parte e parte-todo;
- divisão de uma quantidade total em partes proporcionais a uma razão dada;
- reconhecimento de razões equivalentes e proporções (`a/b = c/d`);
- determinação de termos desconhecidos em proporções por fator de escala ou propriedade fundamental (`a × d = b × c`).

Os exercícios devem priorizar o raciocínio multiplicativo e o uso de fatores de escala simples, evitando que o jogador recorra apenas à aplicação mecânica de regras sem compreender a relação entre as grandezas.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem apenas exercícios do tipo **conta direta**, com grandezas inteiras positivas e resultados inteiros ou razões irredutíveis exatas. Grandezas inversamente proporcionais, grandezas decimais, regra de três composta, escalas cartográficas e preço por unidade pertencem a especificações próprias.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores de razões e proporções. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                              | skill_id         |
| ----------- | --------------------------------------- | ---------------- |
| GER-RAZ-001 | Representação e simplificação de razões | `rel.razoes`     |
| GER-RAZ-002 | Divisão em partes proporcionais         | `rel.razoes`     |
| GER-PRO-001 | Termo desconhecido em uma proporção     | `rel.proporcoes` |
| GER-PRO-002 | Equivalência de proporções              | `rel.proporcoes` |

Os quatro geradores cobrem as duas habilidades canônicas definidas em `docs/habilidades.md` e relacionadas em `docs/pre-requisitos-e-relacoes.md`:

- **GER-RAZ-001 (`rel.razoes`):** leitura, representação e simplificação de razões (`a:b`);
- **GER-RAZ-002 (`rel.razoes`):** cálculo de partes ou total a partir de uma razão parte-parte ou parte-todo;
- **GER-PRO-001 (`rel.proporcoes`):** cálculo do termo desconhecido em uma proporção direta;
- **GER-PRO-002 (`rel.proporcoes`):** identificação de razões equivalentes que formam uma proporção.

O `skill_id` segue o padrão `rel.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas e sem acentos. A área é **Relações numéricas**; por isso o prefixo é `rel.`.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                                                       |
| --------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| `inicial`       | 1      | Introdução com razões unitárias ou já simplificadas e fatores de escala pequenos (2 a 5).                   |
| `basico`        | 2      | Simplificação simples por fatores comuns pequenos e divisão em partes com totais diretos.                   |
| `intermediario` | 3      | Razões com `mdc > 1`, fatores de escala intermediários e proporções em qualquer posição do termo ausente.   |
| `avancado`      | 4      | Razões maiores, simplificações em múltiplas etapas e proporções sem fator inteiro direto entre numeradores. |
| `superior`      | 5      | Valores maiores, razões próximas entre distratores e necessidade de simplificar antes de escalar.           |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                                                                    |
| -------------- | -------------------------------------------------------------------------------------------- |
| `conta_direta` | O jogador resolve uma pergunta explícita sobre uma razão, divisão proporcional ou proporção. |

**Tipos de resposta:**

| answer_type | expected_answer                                                                 | accepted_answers                                                                                            |
| ----------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `ratio`     | String no formato `"a:b"`, representando a razão entre dois inteiros positivos. | Normalmente vazio; a equivalência é verificada por produtos cruzados (ou forma irredutível quando exigida). |
| `integer`   | Número inteiro positivo.                                                        | Normalmente vazio.                                                                                          |

O tipo `ratio` é uma extensão necessária ao contrato compartilhado dos geradores. Ele é usado quando a resposta representa uma razão entre duas grandezas (`a:b`), e não um número único ou fração de um todo.

Os tipos `decimal`, `expression`, `term_set`, `fraction` e `percentage` não são usados nesta versão de razões e proporções.

### 2.4. Normalização de respostas

A normalização é responsabilidade do avaliador, não do gerador. Ainda assim, o contrato precisa ser explícito para evitar ambiguidade.

#### Respostas em razão (`ratio`)

- O formato canônico é `"a:b"`, onde `a` e `b` são inteiros positivos.
- Aceitar `"a:b"`, `"a : b"`, `"a/b"` e `"a / b"`.
- Remover espaços antes e depois dos termos e ao redor do separador (`:` ou `/`).
- Exigir dois termos inteiros positivos (`a > 0` e `b > 0`).
- Rejeitar zero, números negativos, decimais, números mistos, letras e mais de um separador.
- Quando `parameters.forma_esperada` for `"irredutivel"`, exigir que `mdc(a, b) = 1`.
- Quando `parameters.forma_esperada` for `"equivalente"`, aceitar qualquer razão `c:d` tal que `a × d = b × c`, comparando por produtos cruzados sem ponto flutuante.

#### Respostas inteiras (`integer`)

- Aceitar inteiros positivos com ou sem separador de milhar válido (ponto a cada três dígitos) e sinal `+` opcional.
- Remover espaços nas extremidades.
- Rejeitar decimais, frações, razões, sinais negativos e caracteres não numéricos.

**Exemplos de normalização de razão:**

| Entrada | Resposta esperada | `forma_esperada` | Resultado                                 |
| ------- | ----------------- | ---------------- | ----------------------------------------- |
| `3:4`   | `3:4`             | `irredutivel`    | Aceita.                                   |
| `3 : 4` | `3:4`             | `irredutivel`    | Aceita.                                   |
| `3/4`   | `3:4`             | `irredutivel`    | Aceita.                                   |
| `6:8`   | `3:4`             | `irredutivel`    | Rejeitada; não está na forma irredutível. |
| `6:8`   | `3:4`             | `equivalente`    | Aceita (`6 × 4 = 8 × 3`).                 |
| `0:4`   | `3:4`             | qualquer         | Rejeitada; termo não positivo.            |
| `-3:4`  | `3:4`             | qualquer         | Rejeitada; termo negativo.                |
| `4:3`   | `3:4`             | qualquer         | Rejeitada; ordem invertida.               |

### 2.5. Termos e formatos

| Termo             | Definição                                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| Razão             | Comparação multiplicativa entre duas quantidades `a` e `b`, escrita como `a:b`.                             |
| Antecedente       | Primeiro termo da razão (`a` em `a:b`).                                                                     |
| Consequente       | Segundo termo da razão (`b` em `a:b`).                                                                      |
| Forma irredutível | Razão `a:b` em que `mdc(a, b) = 1`.                                                                         |
| Parte-parte       | Razão que compara duas partes distintas entre si (ex.: `3` bolas azuis para `2` vermelhas).                 |
| Parte-todo        | Razão que compara uma parte com a soma total das partes (ex.: `3` azuis em `5` no total).                   |
| Proporção         | Igualdade entre duas razões equivalentes: `a:b = c:d` (ou `a/b = c/d`).                                     |
| Fator de escala   | Número pelo qual antecedente e consequente são multiplicados ou divididos para gerar uma razão equivalente. |
| Soma das partes   | Soma `a + b` dos termos de uma razão irredutível na divisão proporcional.                                   |

Nesta versão:

- todos os termos de razões e quantidades são inteiros estritamente positivos (`>= 1`);
- não são geradas razões `1:1` quando o objetivo for comparar grandezas distintas em proporções triviais, salvo quando permitido pelo gerador;
- todas as divisões e termos desconhecidos produzem resultados inteiros exatos;
- não são gerados números negativos, decimais ou dízimas periódicas.

### 2.6. Fronteiras entre geradores

Algumas habilidades se sobrepõem conceitualmente. Para evitar exercícios ambíguos, valem as seguintes fronteiras:

- **Representação e simplificação de razões (`GER-RAZ-001`):** o foco é expressar e simplificar a relação multiplicativa entre duas quantidades (`a:b`). A resposta é uma razão (`ratio`).
- **Divisão em partes proporcionais (`GER-RAZ-002`):** o foco é usar uma razão `a:b` para encontrar uma parte ou o total. A resposta é uma quantidade inteira (`integer`).
- **Termo desconhecido em uma proporção (`GER-PRO-001`):** o foco é resolver `a:b = c:x` (ou variações de posição de `x`). A resposta é um inteiro (`integer`).
- **Equivalência de proporções (`GER-PRO-002`):** o foco é identificar, dentre quatro razões, qual mantém a mesma relação multiplicativa de uma razão de referência. A resposta é uma razão (`ratio`).
- **Frações (`GER-FRA-00x`):** o foco é parte de um inteiro e equivalência fracionária (`a/b`), não comparação parte-parte entre duas grandezas.
- **Porcentagens (`GER-POR-00x`):** o foco é proporção de base 100 (`p%`).
- **Escalas e Preço por unidade:** pertencem à área de **Pensamento quantitativo** e possuem unidades específicas (cm/km, R$/unidade) em especificação própria.
- **Termos desconhecidos (`RAC-xxx`):** pertence a **Raciocínio matemático**, focado em igualdades aditivas/multiplicativas simples, sem estrutura de proporção entre duas razões.

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                        |
| ---------------- | ---------------------------------------------------------------- |
| ID               | Identificador único do gerador (`GER-RAZ-00x` ou `GER-PRO-00x`). |
| Habilidade       | Habilidade trabalhada pelo exercício e seu `skill_id`.           |
| Objetivo         | Competência que o exercício pretende desenvolver.                |
| Estratégias      | Formas de raciocínio estimuladas.                                |
| Parâmetros       | Características utilizadas na geração, com tipo e faixa.         |
| Faixas por nível | Limites numéricos concretos para cada nível nominal.             |
| Algoritmo        | Passos determinísticos de geração, com validação e rejeição.     |
| Validação        | Regras para garantir a validade do exercício.                    |
| Distratores      | Alternativas erradas plausíveis, derivadas de erros comuns.      |
| Explicação       | Estratégia de resolução apresentada ao jogador, em template.     |
| Exemplos         | Pelo menos um exemplo por nível.                                 |

Os geradores devem ser independentes do sistema de progressão. Sua responsabilidade é produzir exercícios válidos conforme os parâmetros recebidos e a semente fornecida.

---

## 4. Geradores

Nas tabelas de faixas, os valores indicam os limites permitidos para o nível nominal. O gerador deve sortear apenas combinações que satisfaçam **todas** as restrições ao mesmo tempo. Quando uma combinação violar alguma restrição, ela deve ser rejeitada e a geração deve retentar até `max_attempts` (padrão 100).

## 4.1. GER-RAZ-001 — Representação e simplificação de razões

**Habilidade:** Razões (`rel.razoes`).

**Objetivo:** desenvolver a capacidade de expressar a relação multiplicativa entre duas quantidades na forma de razão `a:b` e simplificá-la até a forma irredutível.

### Estratégias estimuladas

- Identificar a ordem correta dos termos na razão (antecedente e consequente).
- Dividir ambos os termos pelo máximo divisor comum (`mdc`).
- Simplificar em etapas usando divisores comuns conhecidos (2, 3, 5, 10).
- Distinguir relação parte-parte de relação parte-todo quando o enunciado envolver o total.

### Parâmetros de geração

| Parâmetro             | Tipo    | Descrição                                                             |
| --------------------- | ------- | --------------------------------------------------------------------- |
| `tipo`                | enum    | `parte_parte` ou `parte_todo`.                                        |
| `valor_a`             | inteiro | Primeira quantidade informada no enunciado.                           |
| `valor_b`             | inteiro | Segunda quantidade informada no enunciado (ou total em `parte_todo`). |
| `antecedente`         | inteiro | Antecedente da razão simplificada.                                    |
| `consequente`         | inteiro | Consequente da razão simplificada.                                    |
| `fator_simplificacao` | inteiro | `mdc(valor_a, valor_b)` usado para simplificar.                       |
| `forma_esperada`      | enum    | Sempre `"irredutivel"`.                                               |
| `max_termo`           | inteiro | Limite superior dos termos exibidos no nível.                         |

### Faixas por nível

| Nível           | tipos                       | termos irredutíveis (`a`, `b`) | fator de simplificação (`mdc`) | termo máximo |
| --------------- | --------------------------- | ------------------------------ | ------------------------------ | ------------ |
| `inicial`       | `parte_parte`               | `1–5`                          | `2–3`                          | `15`         |
| `basico`        | `parte_parte`               | `1–8`                          | `2–5`                          | `40`         |
| `intermediario` | `parte_parte`, `parte_todo` | `2–12`                         | `2–10`                         | `120`        |
| `avancado`      | `parte_parte`, `parte_todo` | `2–20`                         | `3–15`                         | `300`        |
| `superior`      | `parte_parte`, `parte_todo` | `3–30`                         | `4–25`                         | `750`        |

Observações:

- Os termos irredutíveis `a` e `b` devem ser coprimos (`mdc(a, b) = 1`).
- Em `parte_parte`, `a` e `b` não podem ser iguais (`a !== b`), para evitar razões triviais `1:1`.
- Em `parte_todo`, sorteia-se a parte `a` e a outra parte `c` (coprima com `a`), definindo o todo como `b = a + c`; assim `a < b` e `mdc(a, b) = 1`.
- `fator_simplificacao` é sempre maior que `1` nesta versão, garantindo que o exercício exija simplificação.
- `valor_a = a × fator_simplificacao` e `valor_b = b × fator_simplificacao` (ambos `<= max_termo`).

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Sortear `antecedente` e `consequente` (ou `outra_parte` em `parte_todo`) dentro da faixa, garantindo `antecedente !== consequente` e `mdc(antecedente, consequente) = 1`.
4. Sortear `fator_simplificacao` na faixa do nível (`>= 2`).
5. Calcular `valor_a = antecedente × fator_simplificacao` e `valor_b = consequente × fator_simplificacao`.
6. Verificar se `valor_a <= max_termo` e `valor_b <= max_termo`.
7. Montar o enunciado, a resposta `"antecedente:consequente"` e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- `valor_a` e `valor_b` devem ser inteiros positivos e `<= max_termo`.
- `mdc(antecedente, consequente)` deve ser `1`.
- `fator_simplificacao` deve ser inteiro `>= 2` e igual a `mdc(valor_a, valor_b)`.
- `answer_type` deve ser `"ratio"` e `parameters.forma_esperada` deve ser `"irredutivel"`.
- `accepted_answers` deve ficar vazio.
- A explicação deve conter o fator de simplificação e a razão irredutível.

### Distratores

- Inverter antecedente e consequente (`consequente:antecedente`).
- Simplificar apenas parcialmente (dividir por um divisor menor que o `mdc`, quando composto).
- Subtrair uma constante em vez de dividir (`(valor_a - k):(valor_b - k)`).
- Usar o complemento parte-todo no lugar da parte-parte (ou vice-versa).
- Simplificar apenas um dos termos.

Os distratores devem ser razões válidas (`"x:y"`), distintas entre si e não equivalentes à resposta (ou, se não irredutíveis, distintos da forma canônica). Nesta versão, priorizar distratores matematicamente não equivalentes à resposta.

### Explicação (template)

Para `parte_parte`:

> A razão inicial é `{valor_a}:{valor_b}`. Dividindo ambos os termos pelo máximo divisor comum (`{fator_simplificacao}`), obtemos `{antecedente}:{consequente}`.

Para `parte_todo`:

> A razão entre a parte e o total é `{valor_a}:{valor_b}`. Dividindo ambos os termos por `{fator_simplificacao}`, obtemos `{antecedente}:{consequente}`.

### Exemplos por nível

- **Inicial:** razão simplificada de `6` para `4` → `3:2`.
- **Básico:** razão simplificada de `15` para `25` → `3:5`.
- **Intermediário:** em um grupo com `24` itens de um total de `40`, qual a razão parte-todo? → `3:5`.
- **Avançado:** razão simplificada de `84` para `126` → `2:3`.
- **Superior:** razão simplificada de `345` para `575` → `3:5`.

---

## 4.2. GER-RAZ-002 — Divisão em partes proporcionais

**Habilidade:** Razões (`rel.razoes`).

**Objetivo:** desenvolver a capacidade de usar uma razão `a:b` para determinar uma parte desconhecida ou o valor de cada parte a partir do total ou da outra parte.

### Estratégias estimuladas

- Calcular o total de partes da razão (`a + b`) e encontrar o valor de 1 parte (`total ÷ (a + b)`).
- Encontrar o fator multiplicativo entre a parte conhecida e seu termo na razão (`valor_conhecido ÷ a`).
- Multiplicar o valor de 1 parte pelo termo correspondente à quantidade procurada.
- Verificar a plausibilidade conferindo se a soma das partes fecha o total.

### Parâmetros de geração

| Parâmetro   | Tipo    | Descrição                                          |
| ----------- | ------- | -------------------------------------------------- |
| `tipo`      | enum    | `parte_pelo_total` ou `parte_pela_outra`.          |
| `razao_a`   | inteiro | Primeiro termo da razão irredutível.               |
| `razao_b`   | inteiro | Segundo termo da razão irredutível.                |
| `fator`     | inteiro | Valor correspondente a 1 parte da razão.           |
| `parte_a`   | inteiro | Valor real da primeira parte (`razao_a × fator`).  |
| `parte_b`   | inteiro | Valor real da segunda parte (`razao_b × fator`).   |
| `total`     | inteiro | Soma das duas partes (`parte_a + parte_b`).        |
| `alvo`      | enum    | `"a"` ou `"b"`, indicando qual parte é perguntada. |
| `resultado` | inteiro | Valor da parte perguntada.                         |
| `max_total` | inteiro | Limite superior do total no nível.                 |

### Faixas por nível

| Nível           | tipos                                  | termos (`a`, `b`) | fator  | total máx. |
| --------------- | -------------------------------------- | ----------------- | ------ | ---------- |
| `inicial`       | `parte_pela_outra`                     | `1–4`             | `2–5`  | `40`       |
| `basico`        | `parte_pela_outra`, `parte_pelo_total` | `1–6`             | `2–8`  | `100`      |
| `intermediario` | `parte_pela_outra`, `parte_pelo_total` | `2–9`             | `3–15` | `300`      |
| `avancado`      | `parte_pela_outra`, `parte_pelo_total` | `2–15`            | `4–30` | `1.000`    |
| `superior`      | `parte_pela_outra`, `parte_pelo_total` | `3–25`            | `5–60` | `3.000`    |

Observações:

- `razao_a` e `razao_b` devem ser coprimos (`mdc(razao_a, razao_b) = 1`) e distintos (`razao_a !== razao_b`).
- `fator` é sempre um inteiro `>= 2`.
- Em `parte_pelo_total`, o enunciado informa a razão `a:b` e o `total`, pedindo `parte_a` ou `parte_b`.
- Em `parte_pela_outra`, o enunciado informa a razão `a:b` e uma das partes, pedindo a outra parte.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Sortear `razao_a` e `razao_b` distintos e coprimos dentro da faixa.
4. Sortear `fator` dentro da faixa, respeitando `total = (razao_a + razao_b) × fator <= max_total`.
5. Calcular `parte_a = razao_a × fator`, `parte_b = razao_b × fator` e `total = parte_a + parte_b`.
6. Sortear `alvo` entre `"a"` e `"b"`, definindo `resultado`.
7. Montar o enunciado, a resposta inteira e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- `razao_a`, `razao_b` e `fator` devem ser inteiros positivos, com `mdc(razao_a, razao_b) = 1`, `razao_a !== razao_b` e `fator >= 2`.
- `parte_a + parte_b === total` e `total <= max_total`.
- `resultado` deve ser exatamente `parte_a` (se `alvo = "a"`) ou `parte_b` (se `alvo = "b"`).
- `answer_type` deve ser `"integer"`.
- A explicação deve conter o valor de 1 parte (`fator`) e o `resultado`.

### Distratores

- Responder o valor da outra parte (`parte_b` quando o alvo é `parte_a`).
- Dividir o total pelo termo da razão sem somar os termos (`total ÷ razao_a`).
- Somar a diferença aditiva em vez de usar o fator multiplicativo (`outra_parte + |razao_a - razao_b|`).
- Multiplicar pelo termo errado ou usar `fator ± 1`.
- Responder o próprio `fator` (valor de 1 parte) sem multiplicar pelo termo alvo.

Os distratores devem ser inteiros positivos, distintos entre si e diferentes da resposta.

### Explicação (template)

Para `parte_pelo_total`:

> A razão `{razao_a}:{razao_b}` tem `{soma_partes}` partes no total (`{razao_a} + {razao_b}`). Cada parte vale `{total} ÷ {soma_partes} = {fator}`. Logo, a parte procurada vale `{termo_alvo} × {fator} = {resultado}`.

Para `parte_pela_outra`:

> A parte conhecida corresponde a `{termo_conhecido}` partes da razão, então cada parte vale `{parte_conhecida} ÷ {termo_conhecido} = {fator}`. Logo, a outra parte vale `{termo_alvo} × {fator} = {resultado}`.

### Exemplos por nível

- **Inicial:** razão `2:3`; se a primeira parte vale `6`, quanto vale a segunda? → `9`.
- **Básico:** razão `2:5` e total `35`; quanto vale a menor parte? → `10`.
- **Intermediário:** razão `4:7` e total `132`; quanto vale a maior parte? → `84`.
- **Avançado:** razão `5:12`; se a segunda parte vale `180`, quanto vale a primeira? → `75`.
- **Superior:** razão `7:18` e total `1.250`; quanto vale a segunda parte? → `900`.

---

## 4.3. GER-PRO-001 — Termo desconhecido em uma proporção

**Habilidade:** Proporções (`rel.proporcoes`).

**Objetivo:** desenvolver a capacidade de determinar o termo desconhecido em uma proporção direta `a:b = c:d`, explorando fatores de escala entre razões ou dentro da própria razão.

### Estratégias estimuladas

- Identificar o fator multiplicativo entre os antecedentes ou consequentes (`c = k × a`, logo `d = k × b`).
- Identificar a razão interna entre antecedente e consequente (`b = m × a`).
- Simplificar a razão conhecida antes de escalar para a segunda razão.
- Aplicar a propriedade fundamental das proporções (`a × d = b × c`) quando nenhum fator inteiro direto for evidente.

### Parâmetros de geração

| Parâmetro           | Tipo    | Descrição                                                |
| ------------------- | ------- | -------------------------------------------------------- |
| `a`                 | inteiro | Primeiro termo da proporção.                             |
| `b`                 | inteiro | Segundo termo da proporção.                              |
| `c`                 | inteiro | Terceiro termo da proporção.                             |
| `d`                 | inteiro | Quarto termo da proporção.                               |
| `posicao_incognita` | enum    | `"a"`, `"b"`, `"c"` ou `"d"`.                            |
| `razao_base_a`      | inteiro | Antecedente da razão irredutível base.                   |
| `razao_base_b`      | inteiro | Consequente da razão irredutível base.                   |
| `fator_1`           | inteiro | Fator multiplicativo da primeira razão.                  |
| `fator_2`           | inteiro | Fator multiplicativo da segunda razão.                   |
| `resultado`         | inteiro | Valor do termo desconhecido.                             |
| `max_termo`         | inteiro | Limite superior de qualquer termo da proporção no nível. |

### Faixas por nível

| Nível           | posições da incógnita | razão base (`r_a`, `r_b`) | fator 1 | fator 2 | termo máx. |
| --------------- | --------------------- | ------------------------- | ------- | ------- | ---------- |
| `inicial`       | `c`, `d`              | `1–4`                     | `1`     | `2–5`   | `20`       |
| `basico`        | `b`, `c`, `d`         | `1–6`                     | `1–2`   | `2–8`   | `60`       |
| `intermediario` | `a`, `b`, `c`, `d`    | `2–9`                     | `1–4`   | `2–12`  | `150`      |
| `avancado`      | `a`, `b`, `c`, `d`    | `2–12`                    | `2–8`   | `3–15`  | `400`      |
| `superior`      | `a`, `b`, `c`, `d`    | `3–20`                    | `3–15`  | `4–25`  | `1.000`    |

Observações:

- A proporção é construída a partir de uma razão base irredutível `r_a:r_b` (`mdc(r_a, r_b) = 1`, `r_a !== r_b`), multiplicada por `fator_1` (gerando `a:b`) e por `fator_2` (gerando `c:d`).
- `fator_1` e `fator_2` devem ser distintos (`fator_1 !== fator_2`) para evitar proporções idênticas (`a:b = a:b`).
- Nos níveis `avancado` e `superior`, priorizar `mdc(fator_1, fator_2) = 1` ou `fator_2 % fator_1 !== 0`, estimulando simplificar `a:b` antes de multiplicar por `fator_2` (ou usar produtos cruzados).

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `razao_base_a` e `razao_base_b` distintos e coprimos dentro da faixa.
3. Sortear `fator_1` e `fator_2` distintos dentro das faixas do nível.
4. Calcular `a = razao_base_a × fator_1`, `b = razao_base_b × fator_1`, `c = razao_base_a × fator_2` e `d = razao_base_b × fator_2`.
5. Verificar se todos os quatro termos são `<= max_termo`.
6. Sortear `posicao_incognita` entre as posições permitidas no nível e definir `resultado`.
7. Montar o enunciado usando `x` na posição sorteada, a resposta inteira e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- `a × d === b × c` deve ser exato.
- Todos os quatro termos devem ser inteiros positivos e `<= max_termo`.
- `fator_1 !== fator_2` e `mdc(razao_base_a, razao_base_b) = 1`.
- `answer_type` deve ser `"integer"`.
- A explicação deve mostrar a relação multiplicativa ou a simplificação e conter o `resultado`.

### Distratores

- Erro aditivo: somar a diferença entre os termos em vez de multiplicar (ex.: `b + (c - a)`).
- Inverter a razão na multiplicação cruzada (`a × c ÷ b` em vez de `b × c ÷ a`).
- Usar o fator errado (`fator_1` no lugar de `fator_2` ou `fator ± 1`).
- Responder um dos termos já dados ou o valor da razão base sem escalonar.

Os distratores devem ser inteiros positivos, distintos entre si e diferentes da resposta.

### Explicação (template)

Quando `fator_2` for múltiplo de `fator_1` (fator direto `k = fator_2 ÷ fator_1`):

> Na proporção `{a}:{b} = {c}:{d}`, o fator multiplicativo entre as razões é `{k}`. Aplicando esse fator ao termo correspondente, obtemos `x = {resultado}`.

Quando exigir simplificação prévia (ou propriedade fundamental):

> Simplificando a razão conhecida para `{razao_base_a}:{razao_base_b}`, multiplicamos pelo fator correspondente (`{fator_alvo}`) e encontramos `x = {resultado}` (verificação: `{a} × {d} = {b} × {c}`).

### Exemplos por nível

- **Inicial:** `2:3 = 6:x` → `x = 9`.
- **Básico:** `4:5 = x:20` → `x = 16`.
- **Intermediário:** `x:18 = 10:15` → `x = 12`.
- **Avançado:** `14:21 = 10:x` → `x = 15`.
- **Superior:** `28:49 = x:35` → `x = 20`.

---

## 4.4. GER-PRO-002 — Equivalência de proporções

**Habilidade:** Proporções (`rel.proporcoes`).

**Objetivo:** desenvolver a capacidade de reconhecer razões equivalentes que formam uma proporção, diferenciando crescimento multiplicativo (proporcional) de crescimento aditivo.

### Estratégias estimuladas

- Simplificar a razão de referência e as razões candidatas até a forma irredutível.
- Verificar se antecedente e consequente foram multiplicados pelo mesmo fator.
- Descartar armadilhas aditivas (somar o mesmo número aos dois termos).
- Conferir equivalência pelo produto cruzado (`a × d = b × c`).

### Parâmetros de geração

| Parâmetro           | Tipo    | Descrição                                                                        |
| ------------------- | ------- | -------------------------------------------------------------------------------- |
| `referencia_a`      | inteiro | Antecedente da razão de referência.                                              |
| `referencia_b`      | inteiro | Consequente da razão de referência.                                              |
| `candidatos`        | lista   | Quatro razões candidatas (uma equivalente e três distratores).                   |
| `resposta`          | string  | Razão equivalente no formato `"c:d"`.                                            |
| `forma_esperada`    | enum    | `"equivalente"` (aceita qualquer representação equivalente à candidata correta). |
| `fator_equivalente` | inteiro | Fator multiplicativo entre a referência e a candidata correta (quando inteiro).  |
| `max_termo`         | inteiro | Limite superior dos termos das razões no nível.                                  |

### Faixas por nível

| Nível           | razão base (`r_a`, `r_b`) | fator da referência | fator da correta | termo máx. |
| --------------- | ------------------------- | ------------------- | ---------------- | ---------- |
| `inicial`       | `1–4`                     | `1`                 | `2–4`            | `20`       |
| `basico`        | `1–6`                     | `1–2`               | `2–6`            | `50`       |
| `intermediario` | `2–9`                     | `2–4`               | `3–10`           | `120`      |
| `avancado`      | `2–15`                    | `2–6`               | `3–12`           | `300`      |
| `superior`      | `3–20`                    | `3–10`              | `4–20`           | `600`      |

Observações:

- Sempre são apresentadas exatamente quatro razões candidatas: exatamente **uma** equivalente à referência e **três** não equivalentes.
- A razão correta deve ser diferente da razão de referência apresentada (não repetir exatamente `referencia_a:referencia_b`).
- Nenhuma das três razões distratoras pode ser equivalente à razão de referência (`referencia_a × d !== referencia_b × c`).
- Nos níveis `avancado` e `superior`, incluir distratores com soma constante (`(referencia_a + k):(referencia_b + k)`) e com termos próximos à resposta correta (`c:(d ± 1)`).

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear uma razão base irredutível `r_a:r_b` (`mdc(r_a, r_b) = 1`, `r_a !== r_b`).
3. Sortear `fator_ref` e `fator_resp` distintos dentro das faixas, garantindo que todos os termos fiquem `<= max_termo`.
4. Definir `referencia = (r_a × fator_ref):(r_b × fator_ref)` e `resposta = (r_a × fator_resp):(r_b × fator_resp)`.
5. Construir três distratores distintos, com termos positivos `<= max_termo` e não equivalentes à referência:
   - erro aditivo: `(referencia_a + k):(referencia_b + k)`;
   - inversão: `(r_b × fator_resp):(r_a × fator_resp)`;
   - perturbação de um termo: `(r_a × fator_resp):(r_b × fator_resp ± 1)`.
6. Embaralhar os quatro candidatos para o enunciado.
7. Montar a explicação mostrando a forma irredutível em comum.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Deve haver exatamente quatro candidatos distintos.
- Exatamente um candidato deve satisfazer `referencia_a × d === referencia_b × c`.
- A razão correta deve ser diferente de `referencia_a:referencia_b`.
- Todos os termos devem ser inteiros positivos e `<= max_termo`.
- `answer_type` deve ser `"ratio"` e `parameters.forma_esperada` deve ser `"equivalente"`.
- A explicação deve mostrar a simplificação ou o fator multiplicativo e conter a `resposta`.

### Distratores

- Os três candidatos não equivalentes gerados no algoritmo.
- Nenhum distrator pode ser equivalente à razão de referência nem repetido.

### Explicação (template)

> A razão `{referencia_a}:{referencia_b}` na forma irredutível é `{r_a}:{r_b}`. Entre as opções, apenas `{resposta}` simplifica para `{r_a}:{r_b}` (multiplicando por `{fator_resp}`), formando uma proporção equivalente.

### Exemplos por nível

- **Inicial:** qual razão é equivalente a `2:3`? Opções: `4:6`, `3:4`, `6:4`, `4:5` → `4:6`.
- **Básico:** qual razão forma proporção com `6:10`? Opções: `9:15`, `8:12`, `10:6`, `9:14` → `9:15`.
- **Intermediário:** qual razão forma proporção com `12:18`? Opções: `10:15`, `14:20`, `15:10`, `10:16` → `10:15`.
- **Avançado:** qual razão forma proporção com `24:36`? Opções: `18:27`, `26:38`, `27:18`, `18:28` → `18:27`.
- **Superior:** qual razão forma proporção com `45:75`? Opções: `36:60`, `48:78`, `60:36`, `36:59` → `36:60`.

---

## 5. Dificuldade

A dificuldade efetiva de cada exercício é calculada pelas mesmas sete dimensões dos demais geradores:

| Dimensão        | Descrição                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------- |
| `magnitude`     | Tamanho dos termos envolvidos na razão ou proporção.                                                          |
| `estrutura`     | Complexidade da relação (parte-parte, parte-todo, posição da incógnita, necessidade de simplificação prévia). |
| `etapas`        | Quantidade de passos mentais necessários (simplificar, somar partes, dividir, escalar).                       |
| `reagrupamento` | Divisões não imediatas ou múltiplos maiores que exigem decomposição mental.                                   |
| `familiaridade` | Quão comum é o tipo de exercício no nível.                                                                    |
| `flexibilidade` | Necessidade de escolher entre fator de escala direto, simplificação ou produto cruzado.                       |
| `dependencias`  | Conhecimentos prévios exigidos, como multiplicação, divisão, `mdc` e equivalência.                            |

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

### Diretrizes por gerador

- **GER-RAZ-001:** a dificuldade cresce com o tamanho do `mdc`, a distinção `parte_todo` e a quantidade de fatores primos envolvidos na simplificação.
- **GER-RAZ-002:** a dificuldade cresce com a soma `a + b`, a necessidade de dividir pelo total de partes antes de multiplicar e o tamanho do fator.
- **GER-PRO-001:** a dificuldade cresce quando a incógnita está na primeira razão (`a` ou `b`), quando `fator_2` não é múltiplo de `fator_1` e quando é preciso simplificar antes de escalar.
- **GER-PRO-002:** a dificuldade cresce com a presença de distratores aditivos próximos e quando a razão de referência não está simplificada.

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
- A verificação de equivalência entre razões deve usar produtos cruzados inteiros (`a × d === b × c`), sem ponto flutuante.

---

## 7. Regras gerais de geração e validação

Todos os geradores devem respeitar as seguintes regras:

1. **Validade matemática:** todo exercício precisa possuir uma resposta correta e verificável.
2. **Objetivo cognitivo:** cada exercício deve ter uma habilidade e uma finalidade de aprendizagem identificáveis (`rel.razoes` ou `rel.proporcoes`).
3. **Controle de dificuldade:** os parâmetros devem respeitar o nível solicitado e as faixas correspondentes.
4. **Variedade:** evitar repetição excessiva de estruturas numéricas. Manter uma janela configurável (padrão 20 exercícios) e rejeitar estrutura já usada nessa janela quando houver alternativa.
5. **Equivalência:** quando `forma_esperada = "equivalente"`, aceitar razões matematicamente equivalentes por produto cruzado; quando `forma_esperada = "irredutivel"`, exigir `mdc(a, b) = 1`.
6. **Consistência:** exercícios equivalentes em complexidade devem apresentar dificuldades semelhantes.
7. **Independência:** os geradores não devem controlar o progresso do jogador nem decidir qual exercício será apresentado.
8. **Reprodutibilidade:** seguir o contrato de semente da seção 6.
9. **Distratores:** todo exercício deve ter distratores plausíveis, derivados de erros comuns (como erro aditivo ou inversão dos termos), nunca iguais ou equivalentes à resposta correta.
10. **Limite de rejeição:** cada geração pode tentar no máximo `max_attempts` (padrão 100). Se esgotar, o motor deve receber um erro estruturado, e não um exercício inválido.
11. **Enunciado:** o `statement` deve ser claro, em português do Brasil, e não pode revelar a resposta nem a estratégia.
12. **Isolamento de responsabilidades:** o gerador produz a instância; normalização, pontuação, adaptação e exibição pertencem a outros componentes.

### Regras específicas de razões e proporções

- Todos os termos e quantidades gerados devem ser inteiros estritamente positivos (`>= 1`).
- Não gerar razões `1:1` em simplificação, divisão proporcional ou equivalência.
- Em `GER-RAZ-001`, `fator_simplificacao` deve ser `>= 2` e a resposta deve estar na forma irredutível.
- Em `GER-RAZ-002`, `parte_a + parte_b === total` e `resultado` deve ser exato.
- Em `GER-PRO-001`, `a × d === b × c` e todos os termos devem ser positivos e `<= max_termo`.
- Em `GER-PRO-002`, deve haver exatamente um candidato equivalente à referência e três distratores não equivalentes.
- A explicação deve apresentar a estratégia usada e conter a resposta formatada.

---

## 8. Contrato de saída dos geradores

Cada gerador deverá produzir uma instância estruturada de exercício compatível com a tabela abaixo.

| Campo              | Tipo             | Obrigatório | Descrição                                                                  |
| ------------------ | ---------------- | ----------- | -------------------------------------------------------------------------- |
| `exercise_id`      | string           | sim         | Identificador único da instância.                                          |
| `generator_id`     | string           | sim         | Identificador do gerador (`GER-RAZ-00x` ou `GER-PRO-00x`).                 |
| `skill_id`         | string           | sim         | Habilidade principal exercitada (`rel.razoes` ou `rel.proporcoes`).        |
| `challenge_type`   | string           | sim         | Tipo de desafio; nesta versão, `conta_direta`.                             |
| `level`            | string           | sim         | Nível nominal solicitado (`inicial` a `superior`).                         |
| `parameters`       | objeto           | sim         | Parâmetros efetivamente usados na geração.                                 |
| `difficulty`       | objeto           | sim         | `level`, `dimensions` e `score` conforme a seção 5.                        |
| `statement`        | string           | sim         | Enunciado apresentado ao jogador.                                          |
| `answer_type`      | string           | sim         | `ratio` ou `integer` nesta versão.                                         |
| `expected_answer`  | número ou string | sim         | Resposta correta; string `"a:b"` quando `ratio`; inteiro quando `integer`. |
| `accepted_answers` | lista            | não         | Outras respostas equivalentes aceitas; normalmente vazia.                  |
| `distractors`      | lista            | sim         | Alternativas erradas plausíveis.                                           |
| `explanation`      | string           | sim         | Estratégia de resolução.                                                   |
| `seed`             | inteiro          | sim         | Semente usada na geração.                                                  |
| `metadata`         | objeto           | não         | Dados auxiliares, como `sequence_index`.                                   |

### Exemplo de instância

```json
{
	"exercise_id": "ex_pro1a4",
	"generator_id": "GER-PRO-001",
	"skill_id": "rel.proporcoes",
	"challenge_type": "conta_direta",
	"level": "intermediario",
	"parameters": {
		"a": 8,
		"b": 12,
		"c": 10,
		"d": 15,
		"posicao_incognita": "d",
		"razao_base_a": 2,
		"razao_base_b": 3,
		"fator_1": 4,
		"fator_2": 5,
		"resultado": 15,
		"max_termo": 150
	},
	"difficulty": {
		"level": "intermediario",
		"dimensions": {
			"magnitude": 2,
			"estrutura": 3,
			"etapas": 3,
			"reagrupamento": 3,
			"familiaridade": 3,
			"flexibilidade": 3,
			"dependencias": 3
		},
		"score": 3
	},
	"statement": "Qual valor de x mantém a proporção 8:12 = 10:x?",
	"answer_type": "integer",
	"expected_answer": 15,
	"accepted_answers": [],
	"distractors": [14, 16, 20],
	"explanation": "Simplificando a razão conhecida para 2:3, multiplicamos pelo fator correspondente (5) e encontramos x = 15 (verificação: 8 × 15 = 12 × 10).",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

O exemplo acima é ilustrativo. O motor pode acrescentar campos, desde que preserve os existentes e mantenha a compatibilidade das versões anteriores.

---

## 9. Evolução prevista

Os geradores desta especificação cobrem a base das habilidades **Razões** e **Proporções**. Versões futuras podem acrescentar:

- **Grandezas inversamente proporcionais:** relações em que o aumento de uma grandeza reduz a outra na mesma razão.
- **Regra de três composta:** proporções envolvendo três ou mais grandezas simultaneamente.
- **Razões com números decimais:** termos não inteiros e fatores decimais exatos.
- **Razões entre três ou mais termos (`a:b:c`):** divisão proporcional em múltiplas partes.
- **Escalas e mapas:** aplicação de razões entre medidas de desenho e medidas reais (integração com `Escalas`).
- **Taxas e rendimento:** velocidade média, consumo e preço por unidade (integração com `Preço por unidade`).
- **Desafios variados:** verdadeiro ou falso, conta reversa e comparação de razões em contextos cotidianos.

Essas extensões devem reutilizar o contrato de saída, o modelo de dificuldade e o contrato de semente definidos neste documento, acrescentando novos `generator_id` e novas regras específicas.
