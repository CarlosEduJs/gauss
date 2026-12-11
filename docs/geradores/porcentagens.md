# Gauss — Especificação dos Geradores de Porcentagens

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da habilidade **Porcentagens**, da área de **Relações numéricas**.

O propósito dessa habilidade é desenvolver a compreensão de porcentagem como uma proporção de base 100 e como uma representação equivalente a frações e decimais, estimulando:

- leitura e interpretação de porcentagens;
- reconhecimento de que `100%` representa o inteiro;
- conversão entre porcentagem, fração e decimal;
- cálculo de uma porcentagem de uma quantidade;
- determinação da parte, do todo ou da porcentagem em uma relação percentual;
- comparação de porcentagens aplicadas a quantidades diferentes;
- uso de referências mentais como `10%`, `25%`, `50%` e `1%`.

Os exercícios devem priorizar a compreensão da relação percentual e a escolha de estratégias de cálculo, não apenas a aplicação mecânica de uma fórmula.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem apenas exercícios do tipo **conta direta**, com porcentagens finitas e não negativas entre `0%` e `100%`, quantidades inteiras não negativas e resultados exatos. Aumentos, descontos, variação percentual, pontos percentuais, porcentagens sucessivas, juros, descontos comerciais, probabilidade e estimativas percentuais serão tratados em especificações próprias.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores de porcentagens. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                                | skill_id           |
| ----------- | ----------------------------------------- | ------------------ |
| GER-POR-001 | Representação e conversão de porcentagens | `rel.porcentagens` |
| GER-POR-002 | Porcentagem de uma quantidade             | `rel.porcentagens` |
| GER-POR-003 | Parte, todo e porcentagem                 | `rel.porcentagens` |
| GER-POR-004 | Comparação de porcentagens                | `rel.porcentagens` |

Os quatro geradores trabalham a mesma habilidade canônica, **Porcentagens**, definida em `docs/habilidades.md`. Eles representam recortes cognitivos diferentes dentro dessa habilidade:

- **GER-POR-001:** leitura e conversão entre porcentagem, fração e decimal;
- **GER-POR-002:** cálculo de uma porcentagem de uma quantidade;
- **GER-POR-003:** relação entre parte, todo e porcentagem;
- **GER-POR-004:** comparação de porcentagens aplicadas a quantidades diferentes.

O `skill_id` segue o padrão `rel.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços. A área é **Relações numéricas**; por isso o prefixo é `rel.`.

A habilidade **Variação percentual**, definida em `docs/habilidades.md` na área de **Pensamento quantitativo**, é distinta de **Porcentagens**. Aumentos e reduções percentuais não fazem parte desta especificação.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                             |
| --------------- | ------ | --------------------------------------------------------------------------------- |
| `inicial`       | 1      | Introdução com porcentagens de referência, valores simples e resultados inteiros. |
| `basico`        | 2      | Prática com múltiplos de 5 e conversões simples.                                  |
| `intermediario` | 3      | Porcentagens inteiras variadas e relações parte-todo.                             |
| `avancado`      | 4      | Porcentagens decimais, valores maiores e resultados não inteiros.                 |
| `superior`      | 5      | Maior precisão, valores próximos e escolha de estratégia.                         |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `conta_direta` | O jogador resolve uma pergunta explícita sobre uma porcentagem, uma conversão, uma quantidade ou uma comparação. |

**Tipos de resposta:**

| answer_type  | expected_answer                                                                   | accepted_answers                                             |
| ------------ | --------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `percentage` | Número entre `0` e `100`, representando a porcentagem. Ex.: `25` significa `25%`. | Normalmente vazio; a comparação é feita pelo valor numérico. |
| `decimal`    | Número decimal finito e não negativo.                                             | Normalmente vazio; a comparação é feita pelo valor numérico. |
| `fraction`   | Fração no formato `"numerador/denominador"`.                                      | Normalmente vazio; a equivalência é matemática.              |

O tipo `percentage` é uma extensão necessária ao contrato compartilhado dos geradores. Ele é usado quando a resposta é uma porcentagem, e não uma quantidade ou um decimal. O valor armazenado é o número percentual, sem o símbolo `%`; a interface acrescenta o símbolo na exibição.

O tipo `decimal` é usado para quantidades e para valores decimais que não representam uma porcentagem. As regras de normalização são as mesmas de `docs/geradores/decimais.md`.

O tipo `fraction` é usado apenas em `GER-POR-001` na conversão de porcentagem para fração. Nesse caso, aplicam-se as mesmas regras de normalização e equivalência definidas em `docs/geradores/fracoes.md`.

Os tipos `integer`, `expression` e `term_set` não são usados nesta versão. Quantidades inteiras são armazenadas como `decimal` para manter um único tipo de resposta para grandezas.

### 2.4. Normalização de respostas

A normalização é responsabilidade do avaliador, não do gerador. Ainda assim, o contrato precisa ser explícito para evitar ambiguidade.

#### Respostas percentuais (`percentage`)

- O valor esperado é um número entre `0` e `100`.
- Aceitar o símbolo `%` opcional, com ou sem espaço antes: `25`, `25%`, `25 %`.
- Aceitar vírgula ou ponto como separador decimal: `12,5%`, `12.5%`.
- Remover espaços antes e depois do número e ao redor do separador decimal.
- Aceitar `+` opcional; rejeitar números negativos.
- Rejeitar letras, símbolos desconhecidos, mais de um símbolo `%`, mais de um separador decimal e números mistos.
- Rejeitar valores fora do intervalo `0` a `100` nesta versão.
- A forma canônica remove zeros desnecessários à direita: `25,0%` equivale a `25%`.
- A comparação deve ser feita por valor numérico exato, com inteiros escalonados.

#### Respostas decimais (`decimal`)

Seguem as regras de `docs/geradores/decimais.md`:

- aceitar vírgula ou ponto como separador decimal;
- aceitar separadores de milhar quando não houver ambiguidade;
- remover espaços;
- rejeitar sinais negativos nesta versão;
- remover zeros à direita na forma canônica;
- comparar por valor numérico exato, sem ponto flutuante para decidir a resposta.

#### Respostas fracionárias (`fraction`)

Seguem as regras de `docs/geradores/fracoes.md`:

- aceitar `a/b`, `a / b` e `a⁄b`;
- exigir numerador e denominador inteiros e denominador maior que zero;
- rejeitar sinais negativos, números mistos e decimais;
- armazenar a resposta na forma irredutível;
- usar `forma_esperada = "irredutivel"` em `GER-POR-001`;
- comparar por produtos cruzados, sem conversão para ponto flutuante.

**Exemplos de normalização percentual:**

| Entrada | Resposta esperada | Resultado                                    |
| ------- | ----------------- | -------------------------------------------- |
| `25`    | `25%`             | Aceita.                                      |
| `25%`   | `25%`             | Aceita.                                      |
| `25 %`  | `25%`             | Aceita.                                      |
| `25,0%` | `25%`             | Aceita.                                      |
| `12,5%` | `12,5%`           | Aceita.                                      |
| `12.5%` | `12,5%`           | Aceita.                                      |
| `-10%`  | qualquer          | Rejeitada nesta versão.                      |
| `110%`  | qualquer          | Rejeitada nesta versão.                      |
| `25%%`  | qualquer          | Rejeitada; símbolo repetido.                 |
| `1/4`   | `25%`             | Rejeitada; a resposta esperada é percentual. |

### 2.5. Termos e formatos

| Termo                 | Definição                                                                                    |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Porcentagem           | Proporção de base 100. Ex.: `25%` significa `25/100`.                                        |
| Percentual            | Número que representa a porcentagem, sem o símbolo. Ex.: em `25%`, o percentual é `25`.      |
| Taxa percentual       | Valor percentual aplicado a uma quantidade. Ex.: os `25` em `25% de 80`.                     |
| Parte                 | Resultado da aplicação de uma porcentagem sobre o todo. Ex.: em `25% de 80`, a parte é `20`. |
| Todo                  | Quantidade de referência que corresponde a `100%`. Ex.: em `25% de 80`, o todo é `80`.       |
| Referência percentual | Valor usado para cálculo mental, como `10%`, `25%`, `50%` ou `1%`.                           |
| Fração decimal        | Fração com denominador `10`, `100`, `1000` ou outra potência de 10.                          |
| Fração equivalente    | Fração que representa o mesmo valor que outra. Ex.: `1/4` e `25/100`.                        |
| Forma irredutível     | Fração cujo numerador e denominador têm máximo divisor comum igual a 1.                      |

Nesta versão:

- apenas porcentagens finitas, não negativas e entre `0%` e `100%` são geradas;
- a quantidade de casas decimais de uma porcentagem é no máximo 2;
- quantidades são inteiras e não negativas;
- resultados podem ser inteiros ou decimais, com no máximo 4 casas;
- zeros à direita não são usados como recurso didático;
- números mistos, dízimas periódicas, notação científica e porcentagens negativas não são gerados nem aceitos;
- o símbolo `%` é exibido na interface, mas não faz parte do valor armazenado.

### 2.6. Fronteiras entre geradores

Algumas habilidades se sobrepõem conceitualmente. Para evitar exercícios ambíguos, valem as seguintes fronteiras:

- **Representação e conversão (`GER-POR-001`):** o foco é reconhecer que porcentagem, fração e decimal podem representar o mesmo valor. A resposta é uma porcentagem, um decimal ou uma fração, conforme o tipo de conversão.
- **Porcentagem de uma quantidade (`GER-POR-002`):** o foco é calcular a parte correspondente a uma porcentagem de um todo conhecido. A resposta é uma quantidade, não uma porcentagem.
- **Parte, todo e porcentagem (`GER-POR-003`):** o foco é determinar o termo ausente na relação `parte = percentual × todo ÷ 100`. A resposta pode ser uma porcentagem ou o todo.
- **Comparação de porcentagens (`GER-POR-004`):** o foco é comparar o efeito de porcentagens aplicadas a quantidades diferentes. A resposta é uma das porcentagens apresentadas.
- **Números decimais (`GER-DEC-00x`):** o foco é representação posicional e operações com decimais. A conversão com porcentagem aparece apenas como ponte em `GER-POR-001`.
- **Frações (`GER-FRA-00x`):** o foco é representação fracionária e suas operações. A conversão com porcentagem aparece apenas como ponte em `GER-POR-001`.
- **Variação percentual:** aumentos, descontos, acréscimos, reduções, porcentagens sucessivas e comparação entre valor inicial e final pertencem a uma especificação própria.
- **Razões e proporções:** regra de três, escalas, proporcionalidade direta e indireta não fazem parte desta versão.
- **Probabilidade:** porcentagens de eventos e frequências relativas pertencem à especificação de probabilidade.
- **Estimativas:** arredondamento e estimativa percentual não fazem parte desta versão.

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                    |
| ---------------- | ------------------------------------------------------------ |
| ID               | Identificador único do gerador (`GER-POR-00x`).              |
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

## 4.1. GER-POR-001 — Representação e conversão de porcentagens

**Habilidade:** Porcentagens (`rel.porcentagens`).

**Objetivo:** desenvolver a compreensão de porcentagem como uma representação equivalente a frações e decimais, com base na relação `p% = p/100`.

### Estratégias estimuladas

- Reconhecer que `100%` corresponde ao inteiro.
- Converter porcentagem em decimal dividindo por 100.
- Converter decimal em porcentagem multiplicando por 100.
- Converter porcentagem em fração usando denominador 100 e simplificando.
- Converter fração em porcentagem ampliando ou simplificando para uma fração de denominador 100.
- Reconhecer porcentagens de referência como `10%`, `25%`, `50%` e `75%`.

### Parâmetros de geração

| Parâmetro              | Tipo    | Descrição                                                                                                       |
| ---------------------- | ------- | --------------------------------------------------------------------------------------------------------------- |
| `tipo`                 | enum    | `porcentagem_para_decimal`, `decimal_para_porcentagem`, `fracao_para_porcentagem` ou `porcentagem_para_fracao`. |
| `percentual`           | decimal | Valor percentual usado no exercício.                                                                            |
| `decimal`              | decimal | Valor decimal equivalente.                                                                                      |
| `numerador`            | inteiro | Numerador da fração usada na conversão.                                                                         |
| `denominador`          | inteiro | Denominador da fração usada na conversão.                                                                       |
| `fracao`               | string  | Fração no formato `"a/b"`, quando houver.                                                                       |
| `casas_decimais`       | inteiro | Quantidade de casas decimais do valor decimal.                                                                  |
| `casas_percentual`     | inteiro | Quantidade de casas decimais da porcentagem.                                                                    |
| `forma_esperada`       | enum    | `irredutivel` para respostas em fração.                                                                         |
| `max_denominador`      | inteiro | Limite superior do denominador.                                                                                 |
| `max_casas_decimais`   | inteiro | Limite de casas decimais no nível.                                                                              |
| `max_casas_percentual` | inteiro | Limite de casas decimais da porcentagem no nível.                                                               |

### Faixas por nível

| Nível           | tipos                 | porcentagem             | casas decimais | denominador | casas da porcentagem | denominador máx. da resposta |
| --------------- | --------------------- | ----------------------- | -------------- | ----------- | -------------------- | ---------------------------- |
| `inicial`       | porcentagem ↔ decimal | 10–100, múltiplos de 10 | 1              | —           | 0                    | —                            |
| `basico`        | todos                 | 5–100, múltiplos de 5   | 1–2            | 2–100       | 0                    | 100                          |
| `intermediario` | todos                 | 1–100, inteiros         | 2–3            | 2–100       | 0                    | 100                          |
| `avancado`      | todos                 | 1–100, até 1 casa       | 3              | 2–200       | 1                    | 1.000                        |
| `superior`      | todos                 | 1–100, até 2 casas      | 3–4            | 2–1.000     | 2                    | 10.000                       |

Observações:

- Em `porcentagem_para_decimal`, a resposta é exatamente `percentual ÷ 100`.
- Em `decimal_para_porcentagem`, a resposta é exatamente `decimal × 100`.
- Em `fracao_para_porcentagem`, a fração deve gerar uma porcentagem finita com quantidade de casas permitida no nível.
- Em `porcentagem_para_fracao`, a fração resposta deve estar na forma irredutível.
- Em `fracao_para_porcentagem`, após simplificação, o denominador deve dividir `10^(2 + casas_percentual)`. Ex.: para porcentagem inteira, o denominador deve dividir `100`; para uma casa decimal, `1.000`; para duas casas, `10.000`.
- Não gerar porcentagens que representem números inteiros quando a resposta esperada for fração, como `100% = 1/1`.
- Não gerar frações que representem `100%` na forma de fração.
- Não usar porcentagens negativas, maiores que `100%` ou com dízima periódica.
- A porcentagem `0%` não é usada nesta versão.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Se `tipo = "porcentagem_para_decimal"`:
   1. Sortear `percentual` dentro da faixa.
   2. Calcular `decimal = percentual ÷ 100` com inteiros escalonados.
   3. Verificar se a quantidade de casas decimais respeita o nível.
   4. A resposta é o decimal.
4. Se `tipo = "decimal_para_porcentagem"`:
   1. Sortear um decimal finito e não negativo dentro da faixa.
   2. Calcular `percentual = decimal × 100`.
   3. Verificar se a porcentagem está entre `0` e `100` e respeita as casas permitidas.
   4. A resposta é a porcentagem.
5. Se `tipo = "fracao_para_porcentagem"`:
   1. Sortear um denominador permitido que gere porcentagem finita.
   2. Sortear um numerador positivo e não múltiplo do denominador.
   3. Simplificar a fração.
   4. Calcular `percentual = numerador ÷ denominador × 100` com inteiros escalonados.
   5. Verificar se a porcentagem está entre `0` e `100` e respeita as casas permitidas.
   6. A resposta é a porcentagem.
6. Se `tipo = "porcentagem_para_fracao"`:
   1. Sortear uma porcentagem dentro da faixa.
   2. Escrever a porcentagem como fração de denominador `100 × 10^casas_percentual`.
   3. Simplificar até a forma irredutível.
   4. Verificar se a fração não representa um número inteiro e se o denominador respeita o limite.
   5. A resposta é a fração irredutível no formato `"a/b"`.
7. Montar o enunciado, a resposta e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- A porcentagem deve ser finita, não negativa, maior que zero e menor ou igual a `100`.
- O decimal deve ser finito e não negativo.
- Em `porcentagem_para_decimal`, a resposta deve ser exatamente `percentual ÷ 100`.
- Em `decimal_para_porcentagem`, a resposta deve ser exatamente `decimal × 100`.
- Em `fracao_para_porcentagem`, a resposta deve ser exatamente o valor da fração multiplicado por 100.
- Em `porcentagem_para_fracao`, a fração resposta deve ser exatamente equivalente à porcentagem.
- A fração resposta deve ser irredutível e ter denominador positivo.
- A fração não pode representar um número inteiro.
- Não gerar dízimas periódicas.
- `parameters.forma_esperada` deve ser `"irredutivel"` quando a resposta for fração.
- `accepted_answers` deve ficar vazio; a equivalência de frações é matemática.
- A quantidade de casas decimais deve respeitar o nível nominal.

### Distratores

Para `porcentagem_para_decimal`:

- Dividir por 10 ou por 1.000 em vez de 100.
- Usar o percentual como decimal, sem dividir por 100.
- Deslocar a vírgula uma casa a mais ou a menos.
- Multiplicar por 100 em vez de dividir.
- Usar o complemento para 100.

Para `decimal_para_porcentagem`:

- Multiplicar por 10 ou por 1.000 em vez de 100.
- Usar o decimal como porcentagem, sem multiplicar por 100.
- Deslocar a vírgula uma casa a mais ou a menos.
- Dividir por 100 em vez de multiplicar.
- Usar o complemento para 1.

Para `fracao_para_porcentagem`:

- Inverter numerador e denominador.
- Usar o denominador como porcentagem.
- Multiplicar por 10 ou por 1.000 em vez de 100.
- Não simplificar antes de calcular.
- Usar a fração complementar.

Para `porcentagem_para_fracao`:

- Usar denominador 10 em vez de 100.
- Não simplificar a fração.
- Inverter numerador e denominador.
- Errar a quantidade de zeros do denominador.
- Usar o percentual como numerador sem escalonar.

Os distratores devem ser matematicamente diferentes da resposta. Em respostas fracionárias, nenhum distrator pode ser equivalente à resposta.

### Explicação (template)

Para `porcentagem_para_decimal`:

> A porcentagem `{percentual}%` significa `{percentual} ÷ 100`. Dividindo por 100, obtemos `{decimal}`.

Para `decimal_para_porcentagem`:

> Para escrever `{decimal}` como porcentagem, multiplicamos por 100: `{decimal} × 100 = {percentual}%`.

Para `fracao_para_porcentagem`:

> A fração `{numerador}/{denominador}` pode ser escrita com denominador `{potencia_de_10}`: `{numerador_escalonado}/{potencia_de_10}`. Isso corresponde a `{percentual}%`.

Para `porcentagem_para_fracao`:

> A porcentagem `{percentual}%` significa `{percentual}/100`. Escrevendo com denominador `{potencia_de_10}` e simplificando, obtemos `{fracao_irredutivel}`.

### Exemplos por nível

- **Inicial:** `30% = 0,3`; `0,7 = 70%`.
- **Básico:** `15% = 0,15`; `1/4 = 25%`; `40% = 2/5`.
- **Intermediário:** `7% = 0,07`; `3/20 = 15%`.
- **Avançado:** `12,5% = 1/8`; `0,875 = 87,5%`.
- **Superior:** `6,25% = 1/16`; `0,1875 = 18,75%`.

---

## 4.2. GER-POR-002 — Porcentagem de uma quantidade

**Habilidade:** Porcentagens (`rel.porcentagens`).

**Objetivo:** desenvolver a capacidade de calcular a parte correspondente a uma porcentagem de uma quantidade inteira, usando conversão para decimal, fração ou referências mentais.

### Estratégias estimuladas

- Converter a porcentagem em decimal e multiplicar pela quantidade.
- Converter a porcentagem em fração e calcular uma fração da quantidade.
- Decompor a porcentagem em partes conhecidas, como `10% + 10% + 5%`.
- Usar `50%`, `25%`, `10%` e `1%` como referências.
- Usar o complemento para `100%` quando ele for mais simples.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                                                           |
| -------------------- | ------- | ----------------------------------------------------------------------------------- |
| `percentual`         | decimal | Porcentagem aplicada à quantidade.                                                  |
| `quantidade`         | inteiro | Todo de referência.                                                                 |
| `resultado`          | decimal | Parte correspondente à porcentagem.                                                 |
| `casas_decimais`     | inteiro | Quantidade de casas decimais do resultado.                                          |
| `max_quantidade`     | inteiro | Limite superior da quantidade no nível.                                             |
| `max_resultado`      | decimal | Limite superior do resultado no nível.                                              |
| `max_casas_decimais` | inteiro | Limite de casas decimais do resultado.                                              |
| `estrategia`         | enum    | `decimal`, `fracao` ou `referencia`, indicando a estratégia sugerida na explicação. |

### Faixas por nível

| Nível           | percentual              | quantidade               | resultado máx. | casas decimais | estratégia                    |
| --------------- | ----------------------- | ------------------------ | -------------- | -------------- | ----------------------------- |
| `inicial`       | 10–100, múltiplos de 10 | múltiplos de 10, até 100 | 100            | 0              | referência                    |
| `basico`        | 5–100, múltiplos de 5   | múltiplos de 10, até 500 | 500            | 0–1            | referência ou fração          |
| `intermediario` | 1–100, inteiros         | 1–1.000                  | 1.000          | 0–2            | decimal ou fração             |
| `avancado`      | 1–100, até 1 casa       | 1–10.000                 | 10.000         | 0–3            | decimal ou fração             |
| `superior`      | 1–100, até 2 casas      | 1–100.000                | 100.000        | 0–4            | decimal, fração ou referência |

Observações:

- A quantidade é sempre inteira e positiva.
- A porcentagem é sempre maior que zero e menor ou igual a `100`.
- O resultado deve ser exato, sem arredondamento.
- O resultado pode ser inteiro ou decimal.
- Pelo menos uma das grandezas deve ser maior que 1 para evitar exercícios triviais.
- A quantidade de casas decimais do resultado deve respeitar o nível.
- O resultado não pode ultrapassar `max_resultado`.
- Não gerar resultados iguais à quantidade, exceto quando a porcentagem for `100%` e o nível permitir.
- Não gerar resultados zero.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `percentual` dentro da faixa.
3. Sortear `quantidade` dentro da faixa.
4. Calcular `resultado = quantidade × percentual ÷ 100` com inteiros escalonados.
5. Verificar se o resultado é finito, positivo e respeita `max_resultado` e `max_casas_decimais`.
6. Escolher a estratégia de explicação conforme o nível e o tipo de valor.
7. Montar o enunciado, a resposta e a explicação.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- A porcentagem deve estar entre `0` e `100`, ser finita e maior que zero.
- A quantidade deve ser um inteiro positivo.
- O resultado deve ser exatamente `quantidade × percentual ÷ 100`.
- O resultado deve ser finito, positivo e menor ou igual a `max_resultado`.
- A quantidade de casas decimais do resultado deve respeitar `max_casas_decimais`.
- O resultado não pode ser uma dízima periódica.
- A resposta deve ser armazenada como `decimal`, sem zeros à direita desnecessários.
- A explicação deve conter o resultado formatado.

### Distratores

- Usar a porcentagem como valor absoluto, sem dividir por 100.
- Multiplicar por 100 em vez de dividir.
- Dividir por 100 em vez de multiplicar.
- Deslocar a vírgula uma casa a mais ou a menos.
- Usar o complemento `(100 − percentual)`.
- Calcular `quantidade ÷ percentual`.
- Errar uma referência de `10%` ou `1%`.
- Esquecer de completar zeros em resultados com casas intermediárias.

Os distratores devem ser decimais finitos, não negativos, distintos entre si e diferentes da resposta.

### Explicação (template)

Para estratégia decimal:

> Converta `{percentual}%` em decimal: `{percentual} ÷ 100 = {decimal}`. Depois multiplique pela quantidade: `{quantidade} × {decimal} = {resultado}`.

Para estratégia de fração:

> Escreva `{percentual}%` como a fração `{fracao}`. Calcule `{fracao}` de `{quantidade}`: `{quantidade} ÷ {denominador} × {numerador} = {resultado}`.

Para estratégia de referência:

> Use referências: `10%` de `{quantidade}` é `{dez_por_cento}`. A partir disso, combine as partes necessárias para obter `{resultado}`.

### Exemplos por nível

- **Inicial:** `50% de 80 = 40`; `20% de 40 = 8`.
- **Básico:** `15% de 200 = 30`; `75% de 120 = 90`.
- **Intermediário:** `7% de 300 = 21`; `12% de 250 = 30`.
- **Avançado:** `12,5% de 800 = 100`; `37,5% de 1.600 = 600`.
- **Superior:** `18,75% de 4.800 = 900`; `6,25% de 7.200 = 450`.

---

## 4.3. GER-POR-003 — Parte, todo e porcentagem

**Habilidade:** Porcentagens (`rel.porcentagens`).

**Objetivo:** desenvolver a compreensão da relação entre parte, todo e porcentagem, determinando o termo ausente em `parte = percentual × todo ÷ 100`.

### Estratégias estimuladas

- Reconhecer que a porcentagem é a razão entre parte e todo.
- Calcular `parte ÷ todo × 100` para encontrar a porcentagem.
- Calcular `parte × 100 ÷ percentual` para encontrar o todo.
- Usar frações equivalentes e simplificação.
- Verificar a plausibilidade do resultado pela ordem de grandeza.
- Usar o complemento quando a parte for próxima do todo.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                              |
| -------------------- | ------- | ------------------------------------------------------ |
| `tipo`               | enum    | `porcentagem` ou `todo`.                               |
| `parte`              | decimal | Parte da relação percentual.                           |
| `todo`               | inteiro | Todo de referência.                                    |
| `percentual`         | decimal | Porcentagem que relaciona parte e todo.                |
| `resultado`          | decimal | Resposta do exercício.                                 |
| `casas_decimais`     | inteiro | Quantidade de casas decimais da parte ou do resultado. |
| `max_todo`           | inteiro | Limite superior do todo no nível.                      |
| `max_resultado`      | decimal | Limite superior do resultado no nível.                 |
| `max_casas_decimais` | inteiro | Limite de casas decimais no nível.                     |

### Faixas por nível

| Nível           | tipos              | todo                        | percentual             | parte       | casas decimais | resultado máx. |
| --------------- | ------------------ | --------------------------- | ---------------------- | ----------- | -------------- | -------------- |
| `inicial`       | porcentagem        | múltiplos de 100, até 1.000 | 10–90, múltiplos de 10 | inteira     | 0              | 1.000          |
| `basico`        | porcentagem e todo | múltiplos de 50, até 1.000  | 5–100, múltiplos de 5  | inteira     | 0              | 1.000          |
| `intermediario` | porcentagem e todo | 1–1.000                     | 1–100, inteiros        | até 2 casas | 0–2            | 1.000          |
| `avancado`      | porcentagem e todo | 1–10.000                    | 1–100, até 1 casa      | até 3 casas | 0–3            | 10.000         |
| `superior`      | porcentagem e todo | 1–100.000                   | 1–100, até 2 casas     | até 4 casas | 0–4            | 100.000        |

Observações:

- A parte nunca é maior que o todo.
- A parte é sempre positiva.
- O todo é sempre inteiro e positivo.
- A porcentagem é sempre maior que zero e menor ou igual a `100`.
- Em `tipo = "porcentagem"`, a resposta é a porcentagem.
- Em `tipo = "todo"`, a resposta é o todo, armazenado como `decimal`.
- O resultado deve ser exato, sem arredondamento.
- Não gerar casos em que a parte seja igual ao todo, exceto quando a porcentagem for `100%` e o nível permitir.
- Não gerar resultados triviais com parte zero ou porcentagem zero.
- A quantidade de casas decimais deve respeitar o nível.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Sortear `percentual` e `todo` dentro das faixas.
4. Calcular `parte = todo × percentual ÷ 100` com inteiros escalonados.
5. Verificar se a parte é positiva, menor ou igual ao todo e respeita `max_casas_decimais`.
6. Se `tipo = "porcentagem"`:
   1. A resposta é `percentual`.
   2. A explicação usa a razão `parte ÷ todo`.
7. Se `tipo = "todo"`:
   1. A resposta é `todo`.
   2. A explicação usa `parte × 100 ÷ percentual`.
8. Montar o enunciado, a resposta e a explicação.
9. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- O todo deve ser um inteiro positivo e respeitar `max_todo`.
- A parte deve ser finita, positiva e menor ou igual ao todo.
- A porcentagem deve ser finita, positiva e menor ou igual a `100`.
- A relação `parte = todo × percentual ÷ 100` deve ser exata.
- O resultado deve ser finito e respeitar `max_resultado`.
- A quantidade de casas decimais deve respeitar `max_casas_decimais`.
- Não gerar dízimas periódicas.
- Em `tipo = "porcentagem"`, a resposta deve ser armazenada como `percentage`.
- Em `tipo = "todo"`, a resposta deve ser armazenada como `decimal`.
- A explicação deve conter o resultado formatado.

### Distratores

Para `tipo = "porcentagem"`:

- Calcular `todo ÷ parte × 100`.
- Usar `parte ÷ todo` sem multiplicar por 100.
- Usar o complemento `100 − percentual`.
- Multiplicar ou dividir por 10 a mais ou a menos.
- Usar a diferença `todo − parte` como porcentagem.
- Trocar parte e todo.

Para `tipo = "todo"`:

- Calcular `parte × percentual ÷ 100`.
- Calcular `parte ÷ percentual × 100` em vez de `parte × 100 ÷ percentual`.
- Usar o complemento da porcentagem.
- Multiplicar ou dividir por 10 a mais ou a menos.
- Usar `parte × 100` sem dividir pela porcentagem.
- Usar a diferença entre parte e todo.

Os distratores devem ser finitos, não negativos, distintos entre si e diferentes da resposta.

### Explicação (template)

Para `tipo = "porcentagem"`:

> A porcentagem é a razão entre a parte e o todo: `{parte} ÷ {todo} = {razao}`. Multiplicando por 100, obtemos `{percentual}%`.

Para `tipo = "todo"`:

> Sabemos que `{parte}` corresponde a `{percentual}%` do todo. Então `{parte} ÷ {percentual}% = {parte} × 100 ÷ {percentual} = {todo}`.

### Exemplos por nível

- **Inicial:** `20 é 20% de 100`; `30 é 30% de 100`.
- **Básico:** `15 é 5% de 300`; `45 é 15% de 300`.
- **Intermediário:** `21 é 7% de 300`; `36 é 12% de 300`.
- **Avançado:** `100 é 12,5% de 800`; `150 é 37,5% de 400`.
- **Superior:** `900 é 18,75% de 4.800`; `1.125 é 37,5% de 3.000`.

---

## 4.4. GER-POR-004 — Comparação de porcentagens

**Habilidade:** Porcentagens (`rel.porcentagens`).

**Objetivo:** desenvolver a capacidade de comparar o efeito de porcentagens aplicadas a quantidades diferentes, percebendo que a maior porcentagem não necessariamente produz o maior valor.

### Estratégias estimuladas

- Calcular cada porcentagem da respectiva quantidade.
- Comparar os valores obtidos, não apenas os percentuais.
- Usar referências mentais para estimar os valores.
- Reconhecer que `50%` de um número pequeno pode ser menor que `10%` de um número grande.
- Alinhar e comparar os resultados pela ordem de grandeza.
- Usar o complemento quando a porcentagem for próxima de `100%`.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                                                      |
| -------------------- | ------- | ------------------------------------------------------------------------------ |
| `alvo`               | enum    | `maior` ou `menor`.                                                            |
| `candidatos`         | lista   | Quatro pares `(percentual, quantidade)` com os respectivos valores calculados. |
| `resposta`           | decimal | Porcentagem vencedora.                                                         |
| `valor_resposta`     | decimal | Valor produzido pela porcentagem vencedora.                                    |
| `max_quantidade`     | inteiro | Limite superior das quantidades no nível.                                      |
| `max_valor`          | decimal | Limite superior dos valores no nível.                                          |
| `max_casas_decimais` | inteiro | Limite de casas decimais dos valores.                                          |

### Faixas por nível

| Nível           | candidatos | quantidade               | percentual              | valor máx. | casas decimais |
| --------------- | ---------- | ------------------------ | ----------------------- | ---------- | -------------- |
| `inicial`       | 4          | múltiplos de 10, até 100 | 10–100, múltiplos de 10 | 100        | 0              |
| `basico`        | 4          | múltiplos de 10, até 500 | 5–100, múltiplos de 5   | 500        | 0              |
| `intermediario` | 4          | 1–1.000                  | 1–100, inteiros         | 1.000      | 0–1            |
| `avancado`      | 4          | 1–10.000                 | 1–100, até 1 casa       | 10.000     | 0–3            |
| `superior`      | 4          | 1–100.000                | 1–100, até 2 casas      | 100.000    | 0–4            |

Observações:

- Sempre são apresentados exatamente quatro candidatos.
- As quatro porcentagens devem ser distintas.
- Os quatro valores calculados devem ser distintos.
- O maior e o menor valores devem ser únicos.
- A resposta é sempre uma das porcentagens apresentadas.
- Em `superior`, os valores devem ser próximos, para exigir cálculo em vez de estimativa grosseira.
- Não gerar candidatos com o mesmo valor, mesmo que as porcentagens sejam diferentes.
- Não gerar porcentagens iguais em candidatos diferentes.
- Não usar porcentagens negativas, maiores que `100%` ou iguais a zero.
- Não gerar valores zero.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `alvo` entre `maior` e `menor`.
3. Gerar quatro pares `(percentual, quantidade)` com porcentagens distintas e dentro das faixas.
4. Calcular o valor de cada par com inteiros escalonados.
5. Verificar se os quatro valores são distintos e respeitam `max_valor` e `max_casas_decimais`.
6. Verificar se existe um único maior e um único menor.
7. Definir a resposta conforme `alvo`.
8. Embaralhar os candidatos para o enunciado.
9. Montar a explicação comparando os valores calculados.
10. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Todas as porcentagens devem ser finitas, positivas e menores ou iguais a `100`.
- Todas as quantidades devem ser inteiras e positivas.
- Deve haver exatamente quatro candidatos.
- As quatro porcentagens devem ser distintas.
- Os quatro valores calculados devem ser distintos.
- A resposta deve ser exatamente uma das porcentagens apresentadas.
- O maior e o menor valores devem ser únicos.
- Os valores devem ser calculados por inteiros escalonados, sem ponto flutuante.
- O valor de cada candidato deve ser exatamente `quantidade × percentual ÷ 100`.
- Os valores devem respeitar `max_valor` e `max_casas_decimais`.
- A explicação deve conter o valor da resposta e a porcentagem vencedora.

### Distratores

- As outras três porcentagens apresentadas.
- Não usar uma porcentagem que produza o mesmo valor da resposta.
- Não usar uma porcentagem que seja equivalente à resposta em outra representação.
- Não usar valores repetidos com quantidades diferentes.

Os distratores são as outras três porcentagens candidatas. Eles devem ser distintos entre si e diferentes da resposta.

### Explicação (template)

> Calcule cada porcentagem: `{percentual_1}% de {quantidade_1} = {valor_1}`, `{percentual_2}% de {quantidade_2} = {valor_2}`, `{percentual_3}% de {quantidade_3} = {valor_3}` e `{percentual_4}% de {quantidade_4} = {valor_4}`. O maior valor é `{maior}` e o menor é `{menor}`. Como o alvo é `{alvo}`, a resposta é `{resposta}%`.

### Exemplos por nível

- **Inicial:** qual é o maior: `10% de 100`, `20% de 90`, `30% de 80`, `40% de 70`? Resposta: `40%` (valor `28`).
- **Básico:** qual é o menor: `15% de 200`, `20% de 250`, `25% de 300`, `30% de 350`? Resposta: `15%` (valor `30`).
- **Intermediário:** qual é o maior: `7% de 300`, `12% de 250`, `15% de 220`, `20% de 140`? Resposta: `15%` (valor `33`).
- **Avançado:** qual é o menor: `12,5% de 800`, `18,5% de 600`, `37,5% de 240`, `6,5% de 1.600`? Resposta: `37,5%` (valor `90`).
- **Superior:** qual é o maior: `18,75% de 4.800`, `37,5% de 2.401`, `6,25% de 14.300`, `12,5% de 7.100`? Resposta: `37,5%` (valor `900,375`).

---

## 5. Dificuldade

A dificuldade efetiva de cada exercício é calculada pelas mesmas sete dimensões dos demais geradores:

| Dimensão        | Descrição                                                                              |
| --------------- | -------------------------------------------------------------------------------------- |
| `magnitude`     | Tamanho dos números, quantidade de algarismos e casas decimais.                        |
| `estrutura`     | Complexidade da representação, como conversão, fração, decimal ou comparação.          |
| `etapas`        | Quantidade de passos mentais necessários.                                              |
| `reagrupamento` | Transportes, simplificações, deslocamentos de vírgula ou divisões intermediárias.      |
| `familiaridade` | Quão comum é o tipo de exercício no nível.                                             |
| `flexibilidade` | Necessidade de escolher entre estratégias, como usar referências, frações ou decimais. |
| `dependencias`  | Conhecimentos prévios exigidos, como frações, decimais e operações básicas.            |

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

Para porcentagens, a dimensão `magnitude` deve considerar o número de algarismos significativos e a quantidade de casas decimais, não apenas o valor absoluto. Uma forma estável é calcular a magnitude sobre o inteiro equivalente sem separadores: `12,5%` é tratado como `125`; `0,125` também é tratado como `125`.

### Diretrizes por gerador

- **GER-POR-001:** a dificuldade cresce com a quantidade de casas decimais, a necessidade de simplificar frações, a alternância entre direções de conversão e o tamanho dos denominadores.
- **GER-POR-002:** a dificuldade cresce com a quantidade, a precisão da porcentagem, a necessidade de decompor referências e a presença de resultados não inteiros.
- **GER-POR-003:** a dificuldade cresce com a direção da relação (encontrar porcentagem ou todo), a necessidade de dividir por uma porcentagem decimal e a presença de casas decimais.
- **GER-POR-004:** a dificuldade cresce com a proximidade entre os valores, a diferença entre quantidades e porcentagens e a necessidade de calcular todos os candidatos.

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
- A aritmética com porcentagens e decimais deve usar inteiros escalonados e uma implementação estável, sem depender de ponto flutuante para decidir a resposta.

---

## 7. Regras gerais de geração e validação

Todos os geradores devem respeitar as seguintes regras:

1. **Validade matemática:** todo exercício precisa possuir uma resposta correta e verificável.
2. **Objetivo cognitivo:** cada exercício deve ter uma habilidade e uma finalidade de aprendizagem identificáveis.
3. **Controle de dificuldade:** os parâmetros devem respeitar o nível solicitado e as faixas correspondentes.
4. **Variedade:** evitar repetição excessiva de estruturas numéricas. Manter uma janela configurável (padrão 20 exercícios) e rejeitar estrutura já usada nessa janela quando houver alternativa.
5. **Equivalência:** aceitar diferentes representações percentuais matematicamente válidas, como `25%`, `25,0%` e `25,00%`.
6. **Consistência:** exercícios equivalentes em complexidade devem apresentar dificuldades semelhantes.
7. **Independência:** os geradores não devem controlar o progresso do jogador nem decidir qual exercício será apresentado.
8. **Reprodutibilidade:** seguir o contrato de semente da seção 6.
9. **Distratores:** todo exercício deve ter distratores plausíveis, derivados de erros comuns, nunca iguais à resposta correta nem triviais.
10. **Limite de rejeição:** cada geração pode tentar no máximo `max_attempts` (padrão 100). Se esgotar, o motor deve receber um erro estruturado, e não um exercício inválido.
11. **Enunciado:** o `statement` deve ser claro, em português do Brasil, e não pode revelar a resposta nem a estratégia.
12. **Isolamento de responsabilidades:** o gerador produz a instância; normalização, pontuação, adaptação e exibição pertencem a outros componentes.

### Regras específicas de porcentagens

- Toda porcentagem gerada deve ser finita, não negativa, maior que zero e menor ou igual a `100`.
- A quantidade de casas decimais de uma porcentagem não pode ultrapassar 2.
- Quantidades são inteiras e não negativas.
- Resultados podem ter no máximo 4 casas decimais.
- Cálculos devem usar inteiros escalonados; não usar ponto flutuante para decidir a resposta.
- Não gerar dízimas periódicas.
- Não gerar números mistos, notação científica ou porcentagens negativas.
- Em `GER-POR-001`, a fração resposta deve ser irredutível e a conversão deve ser exata.
- Em `GER-POR-002`, o resultado deve ser exatamente a porcentagem da quantidade, sem arredondamento.
- Em `GER-POR-003`, a parte nunca pode ser maior que o todo.
- Em `GER-POR-004`, os quatro valores devem ser distintos e o maior e o menor devem ser únicos.
- A explicação deve apresentar a estratégia usada e conter a resposta formatada.

---

## 8. Contrato de saída dos geradores

Cada gerador deverá produzir uma instância estruturada de exercício compatível com a tabela abaixo. A estrutura definitiva poderá ser adaptada durante a implementação do motor, mas estes campos são o mínimo esperado.

| Campo              | Tipo                    | Obrigatório | Descrição                                                                                  |
| ------------------ | ----------------------- | ----------- | ------------------------------------------------------------------------------------------ |
| `exercise_id`      | string                  | sim         | Identificador único da instância.                                                          |
| `generator_id`     | string                  | sim         | Identificador do gerador (`GER-POR-00x`).                                                  |
| `skill_id`         | string                  | sim         | Habilidade principal exercitada (`rel.porcentagens`).                                      |
| `challenge_type`   | string                  | sim         | Tipo de desafio; nesta versão, `conta_direta`.                                             |
| `level`            | string                  | sim         | Nível nominal solicitado (`inicial` a `superior`).                                         |
| `parameters`       | objeto                  | sim         | Parâmetros efetivamente usados na geração.                                                 |
| `difficulty`       | objeto                  | sim         | `level`, `dimensions` e `score` conforme a seção 5.                                        |
| `statement`        | string                  | sim         | Enunciado apresentado ao jogador.                                                          |
| `answer_type`      | string                  | sim         | `percentage`, `decimal` ou `fraction` nesta versão.                                        |
| `expected_answer`  | número, string ou lista | sim         | Resposta correta; número percentual quando `percentage`; string `"a/b"` quando `fraction`. |
| `accepted_answers` | lista                   | não         | Outras respostas equivalentes aceitas; normalmente vazia.                                  |
| `distractors`      | lista                   | sim         | Alternativas erradas plausíveis.                                                           |
| `explanation`      | string                  | sim         | Estratégia de resolução.                                                                   |
| `seed`             | inteiro                 | sim         | Semente usada na geração.                                                                  |
| `metadata`         | objeto                  | não         | Dados auxiliares, como `sequence_index`.                                                   |

### Exemplo de instância

```json
{
	"exercise_id": "ex_por3a1",
	"generator_id": "GER-POR-002",
	"skill_id": "rel.porcentagens",
	"challenge_type": "conta_direta",
	"level": "intermediario",
	"parameters": {
		"percentual": 25,
		"quantidade": 240,
		"resultado": 60,
		"casas_decimais": 0,
		"max_quantidade": 1000,
		"max_resultado": 1000,
		"max_casas_decimais": 2,
		"estrategia": "fracao"
	},
	"difficulty": {
		"level": "intermediario",
		"dimensions": {
			"magnitude": 3,
			"estrutura": 3,
			"etapas": 3,
			"reagrupamento": 2,
			"familiaridade": 3,
			"flexibilidade": 3,
			"dependencias": 3
		},
		"score": 3
	},
	"statement": "Quanto é 25% de 240?",
	"answer_type": "decimal",
	"expected_answer": 60,
	"accepted_answers": [],
	"distractors": [24, 96, 600],
	"explanation": "Escreva 25% como a fração 1/4. Calcule 1/4 de 240: 240 ÷ 4 × 1 = 60.",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

O exemplo acima é ilustrativo. O motor pode acrescentar campos, desde que preserve os existentes e mantenha a compatibilidade das versões anteriores.

---

## 9. Evolução prevista

Os geradores desta especificação cobrem a base da habilidade **Porcentagens**. Versões futuras podem acrescentar:

- **Variação percentual:** aumentos, descontos, acréscimos e reduções percentuais.
- **Porcentagens sucessivas:** dois ou mais aumentos ou descontos aplicados em sequência.
- **Pontos percentuais:** diferença entre taxas percentuais.
- **Comparação entre valor inicial e final:** variação absoluta e relativa.
- **Porcentagens em contextos financeiros:** juros simples, juros compostos e descontos comerciais.
- **Porcentagens em contextos de consumo:** preço, desconto, imposto e gorjeta.
- **Estimativa percentual:** aproximação de resultados e avaliação de plausibilidade.
- **Porcentagem de probabilidade:** frequências relativas e chances de eventos.
- **Porcentagens com quantidades decimais:** medidas, preços e grandezas fracionárias.
- **Gráficos e tabelas:** leitura e interpretação de porcentagens em representações visuais.

Essas extensões devem reutilizar o contrato de saída, o modelo de dificuldade e o contrato de semente definidos neste documento, acrescentando novos `generator_id` e novas regras específicas.
