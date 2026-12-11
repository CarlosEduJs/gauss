# Gauss — Especificação dos Geradores de Números Decimais

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da habilidade **Números decimais**, da área de **Relações numéricas**.

O propósito dessa habilidade é desenvolver a compreensão dos números decimais como uma extensão do sistema de numeração posicional, estimulando:

- leitura e interpretação de decimais;
- compreensão do valor posicional dos algarismos;
- composição e decomposição de números decimais;
- comparação e ordenação de valores;
- adição e subtração com alinhamento da vírgula;
- multiplicação e divisão por potências de 10;
- conversão entre frações e decimais finitos.

Os exercícios devem priorizar o raciocínio sobre valor posicional, ordem de grandeza e deslocamento da vírgula, não apenas a aplicação mecânica de algoritmos.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem apenas exercícios do tipo **conta direta**, com decimais finitos e não negativos. Multiplicação e divisão entre decimais arbitrários, arredondamento, estimativa, dízimas periódicas, notação científica, reta numérica e porcentagens serão tratados em especificações próprias, reaproveitando o mesmo contrato de saída.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores de números decimais. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                                  | skill_id       |
| ----------- | ------------------------------------------- | -------------- |
| GER-DEC-001 | Valor posicional e decomposição             | `rel.decimais` |
| GER-DEC-002 | Comparação de decimais                      | `rel.decimais` |
| GER-DEC-003 | Adição e subtração de decimais              | `rel.decimais` |
| GER-DEC-004 | Multiplicação e divisão por potências de 10 | `rel.decimais` |
| GER-DEC-005 | Conversão entre frações e decimais          | `rel.decimais` |

Os cinco geradores trabalham a mesma habilidade canônica, **Números decimais**, definida em `docs/habilidades.md`. Eles representam recortes cognitivos diferentes dentro dessa habilidade:

- **GER-DEC-001:** valor posicional, leitura, composição e decomposição;
- **GER-DEC-002:** comparação e ordem de grandeza;
- **GER-DEC-003:** operações aditivas com alinhamento da vírgula;
- **GER-DEC-004:** deslocamento da vírgula por potências de 10;
- **GER-DEC-005:** relação entre representação fracionária e decimal.

O `skill_id` segue o padrão `rel.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços. A área é **Relações numéricas**; por isso o prefixo é `rel.`.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                             |
| --------------- | ------ | ----------------------------------------------------------------- |
| `inicial`       | 1      | Introdução da habilidade com uma casa decimal e valores simples.  |
| `basico`        | 2      | Prática com duas casas decimais e valores um pouco maiores.       |
| `intermediario` | 3      | Valores com zeros internos, mais casas e comparação menos direta. |
| `avancado`      | 4      | Valores maiores, múltiplas casas e operações com reagrupamento.   |
| `superior`      | 5      | Múltiplas etapas, valores próximos e maior controle posicional.   |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| `conta_direta` | O jogador resolve uma pergunta explícita sobre um número decimal, uma comparação, uma operação ou uma conversão. |

**Tipos de resposta:**

| answer_type | expected_answer                                                                     | accepted_answers                                             |
| ----------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `decimal`   | Número decimal finito e não negativo.                                               | Normalmente vazio; a comparação é feita pelo valor numérico. |
| `fraction`  | Fração no formato `"numerador/denominador"`.                                        | Normalmente vazio; a equivalência é matemática.              |
| `term_set`  | Lista de números (inteiros ou decimais) que representa uma decomposição posicional. | Lista de decomposições equivalentes em outra ordem.          |

O tipo `decimal` já existe no contrato compartilhado dos geradores. Nesta especificação, ele é usado para respostas numéricas com parte fracionária, inclusive quando o resultado for um número inteiro após a operação.

O tipo `fraction` é usado apenas em `GER-DEC-005` na conversão de decimal para fração. Nesse caso, aplicam-se as mesmas regras de normalização e equivalência definidas em `docs/geradores/fracoes.md`.

O tipo `term_set` é usado apenas em `GER-DEC-001` com `tipo = "decompor"`. A resposta é a lista de parcelas posicionais do número; a ordem não importa, mas a soma deve ser exata. Nesse caso, `accepted_answers` pode ficar vazio: o avaliador compara as parcelas como multiconjunto e verifica a soma.

Os tipos `integer` e `expression` não são usados nesta versão.

### 2.4. Normalização de respostas

A normalização é responsabilidade do avaliador, não do gerador. Ainda assim, o contrato precisa ser explícito para evitar ambiguidade.

- **Decimais:** aceitar vírgula ou ponto como separador decimal. Quando ambos aparecem, o último separador é o decimal e o outro é separador de milhar. Ex.: `1.234,5` e `1,234.5` são equivalentes.
- **Ponto isolado:** quando houver apenas ponto e o texto tiver o padrão de grupos de três dígitos, ele deve ser tratado como separador de milhar. Ex.: `1.234` representa mil duzentos e trinta e quatro; `1.2` representa um inteiro e dois décimos.
- **Espaços:** remover espaços antes e depois do número e ao redor do separador decimal.
- **Zeros à direita:** `0,50`, `0,500` e `0,5` são equivalentes. A forma canônica remove zeros desnecessários à direita.
- **Parte inteira:** aceitar zero explícito em `0,5`; não aceitar apenas `,5`.
- **Sinais:** aceitar `+` opcional; rejeitar números negativos nesta versão.
- **Caracteres inválidos:** rejeitar letras, símbolos desconhecidos, mais de um separador decimal e denominadores ou frações quando a resposta esperada for decimal.
- **Frações:** aceitar `a/b`, `a / b` e `a⁄b`; remover espaços; exigir numerador e denominador inteiros; exigir denominador maior que zero; rejeitar denominador zero; rejeitar sinais negativos; rejeitar números mistos e decimais quando a resposta esperada for fração.
- **Conjuntos de termos:** em `GER-DEC-001` com `tipo = "decompor"`, aceitar a mesma lista de parcelas em qualquer ordem; rejeitar termos que não sejam parcelas posicionais válidas.

A comparação de decimais deve ser feita por **valor numérico exato**, não por string e não por ponto flutuante sujeito a erro de arredondamento. Para isso, o gerador deve calcular com inteiros escalonados e converter para decimal apenas na saída.

**Exemplos de normalização:**

| Entrada   | Resposta esperada | Resultado                                   |
| --------- | ----------------- | ------------------------------------------- |
| `0,50`    | `0,5`             | Aceita.                                     |
| `0,5`     | `0,50`            | Aceita.                                     |
| `1.234,5` | `1234,5`          | Aceita.                                     |
| `1,234.5` | `1234,5`          | Aceita.                                     |
| `1.234`   | `1234`            | Aceita como mil duzentos e trinta e quatro. |
| `,5`      | `0,5`             | Rejeitada; falta a parte inteira.           |
| `3/4`     | `0,75`            | Rejeitada; a resposta esperada é decimal.   |
| `0,75`    | `3/4`             | Rejeitada; a resposta esperada é fração.    |
| `-0,5`    | qualquer          | Rejeitada nesta versão.                     |
| `0,5,2`   | qualquer          | Rejeitada; separador decimal ambíguo.       |

### 2.5. Termos e formatos

| Termo              | Definição                                                                       |
| ------------------ | ------------------------------------------------------------------------------- |
| Decimal finito     | Número com quantidade finita de casas decimais. Ex.: `0,25`.                    |
| Parte inteira      | Algarismos à esquerda da vírgula. Ex.: em `12,34`, a parte inteira é `12`.      |
| Parte decimal      | Algarismos à direita da vírgula. Ex.: em `12,34`, a parte decimal é `34`.       |
| Casa decimal       | Posição ocupada por um algarismo após a vírgula.                                |
| Décimo             | Primeira casa decimal. Ex.: `0,7` tem sete décimos.                             |
| Centésimo          | Segunda casa decimal. Ex.: `0,07` tem sete centésimos.                          |
| Milésimo           | Terceira casa decimal. Ex.: `0,007` tem sete milésimos.                         |
| Décimo de milésimo | Quarta casa decimal. Ex.: `0,0007` tem sete décimos de milésimo.                |
| Valor posicional   | Valor de um algarismo conforme sua posição. Ex.: em `3,472`, o `7` vale `0,07`. |
| Potência de 10     | `10`, `100`, `1000` ou `10000`, usada para deslocar a vírgula.                  |
| Fração decimal     | Fração com denominador `10`, `100`, `1000` ou outra potência de 10.             |
| Fração equivalente | Fração que representa o mesmo valor que outra. Ex.: `3/4` e `75/100`.           |

Nesta versão:

- apenas decimais finitos e não negativos são gerados;
- a quantidade máxima de casas decimais é 4;
- zeros à direita da parte decimal não são usados como recurso didático; zeros só aparecem entre dígitos ou imediatamente após a vírgula;
- números mistos, dízimas periódicas e notação científica não são gerados nem aceitos;
- porcentagens não são usadas;
- a vírgula é o separador decimal na exibição; o ponto pode ser aceito na correção.

### 2.6. Fronteiras entre geradores

Algumas habilidades se sobrepõem conceitualmente. Para evitar exercícios ambíguos, valem as seguintes fronteiras:

- **Valor posicional e decomposição (`GER-DEC-001`):** o foco é identificar o valor de um algarismo, decompor um decimal em partes posicionais ou compor um decimal a partir dessas partes. A resposta é um decimal ou uma lista de parcelas posicionais, não uma fração.
- **Comparação (`GER-DEC-002`):** o foco é decidir qual decimal é maior ou menor. A resposta é uma das alternativas apresentadas. Ordenação completa fica para outra versão.
- **Adição e subtração (`GER-DEC-003`):** o foco é operar com alinhamento da vírgula e reagrupamento entre casas. A resposta é um decimal.
- **Multiplicação e divisão por potências de 10 (`GER-DEC-004`):** o foco é o deslocamento da vírgula e a mudança de ordem de grandeza. Não se cobra multiplicação ou divisão entre dois decimais arbitrários.
- **Conversão (`GER-DEC-005`):** o foco é reconhecer a equivalência entre frações e decimais finitos. A conversão com porcentagens pertence à especificação de porcentagens.
- **Frações (`GER-FRA-00x`):** o foco é a representação fracionária e suas operações. A conversão para decimal aparece apenas como ponte em `GER-DEC-005`.
- **Aritmética mental (`GER-ARI-00x`):** o foco são operações com inteiros. Decimais não são usados como resposta nesses geradores.
- **Porcentagens:** não são usadas nesta versão; conversões com porcentagens terão especificação própria.

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                    |
| ---------------- | ------------------------------------------------------------ |
| ID               | Identificador único do gerador (`GER-DEC-00x`).              |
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

### 4.1. GER-DEC-001 — Valor posicional e decomposição

**Habilidade:** Números decimais (`rel.decimais`).

**Objetivo:** desenvolver a compreensão do valor posicional dos algarismos em um número decimal, bem como a composição e a decomposição de decimais em partes.

### Estratégias estimuladas

- Identificar o valor de um algarismo pela posição.
- Relacionar décimos, centésimos, milésimos e décimos de milésimos.
- Decompor um decimal em partes inteiras e fracionárias.
- Compor um decimal a partir de partes posicionais.
- Preencher zeros intermediários sem alterar o valor.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                                                              |
| -------------------- | ------- | -------------------------------------------------------------------------------------- |
| `tipo`               | enum    | `valor_algarismo`, `decompor` ou `compor`.                                             |
| `numero`             | decimal | Número decimal usado no exercício.                                                     |
| `parte_inteira`      | inteiro | Parte inteira do número.                                                               |
| `digitos_decimais`   | lista   | Algarismos após a vírgula, na ordem.                                                   |
| `casas_decimais`     | inteiro | Quantidade de casas decimais do número.                                                |
| `digito`             | inteiro | Algarismo destacado em `valor_algarismo`.                                              |
| `posicao`            | enum    | `decimos`, `centesimos`, `milesimos` ou `decimos_milesimos`.                           |
| `ordem`              | inteiro | Posição decimal: 1 = décimos, 2 = centésimos, 3 = milésimos, 4 = décimos de milésimos. |
| `valor_posicional`   | decimal | Valor do algarismo destacado.                                                          |
| `termos`             | lista   | Parcelas posicionais usadas em `decompor` ou `compor`.                                 |
| `max_inteiros`       | inteiro | Limite superior da parte inteira.                                                      |
| `max_casas_decimais` | inteiro | Limite de casas decimais no nível.                                                     |

### Faixas por nível

| Nível           | parte inteira | casas decimais | zeros                               | tipos                         |
| --------------- | ------------- | -------------- | ----------------------------------- | ----------------------------- |
| `inicial`       | 1–9           | 1              | sem zeros internos                  | `valor_algarismo`, `decompor` |
| `basico`        | 1–99          | 1–2            | zeros permitidos após a vírgula     | todos                         |
| `intermediario` | 1–999         | 2–3            | zeros internos                      | todos                         |
| `avancado`      | 0–9999        | 2–3            | zeros internos e parte inteira zero | todos                         |
| `superior`      | 0–99999       | 3–4            | múltiplos zeros internos            | todos                         |

Observações:

- A parte inteira pode ser zero a partir de `avancado`.
- O número deve ter pelo menos uma casa decimal e pelo menos um algarismo não nulo na parte decimal.
- Não gerar zeros à direita da parte decimal; zeros só aparecem entre dígitos ou imediatamente após a vírgula.
- Em `valor_algarismo`, o algarismo destacado nunca é zero.
- Em `decompor`, os termos devem ser exatamente as parcelas posicionais não nulas do número, incluindo a parte inteira.
- Em `compor`, a quantidade de termos deve ser suficiente para reconstruir o número, sem parcelas redundantes.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Sortear a quantidade de algarismos da parte inteira e o valor da parte inteira.
4. Sortear `casas_decimais` dentro da faixa.
5. Gerar os algarismos decimais, garantindo pelo menos um algarismo não nulo e respeitando a regra de zeros do nível.
6. Montar `numero` a partir da parte inteira e dos algarismos decimais.
7. Se `tipo = "valor_algarismo"`:
   1. Sortear uma posição decimal cujo algarismo seja não nulo.
   2. Definir `digito`, `posicao` e `ordem`.
   3. Calcular `valor_posicional = digito / 10^ordem`.
   4. A resposta é `valor_posicional`.
8. Se `tipo = "decompor"`:
   1. Calcular as parcelas posicionais não nulas do número.
   2. A resposta é a lista `termos`.
9. Se `tipo = "compor"`:
   1. Calcular as parcelas posicionais do número.
   2. Embaralhar a ordem das parcelas.
   3. A resposta é `numero`.
10. Montar o enunciado, a resposta e a explicação.
11. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- O número deve ser finito, não negativo e ter entre 1 e `max_casas_decimais` casas.
- A parte inteira deve respeitar `max_inteiros`.
- Deve existir pelo menos um algarismo não nulo na parte decimal.
- Não pode haver zero à direita da parte decimal.
- Em `valor_algarismo`, `digito` deve ser diferente de zero e `valor_posicional = digito / 10^ordem`.
- Em `decompor`, a resposta deve ser `term_set`, a soma dos termos deve ser exatamente `numero` e cada termo deve ser uma parcela posicional válida.
- Em `compor`, as partes fornecidas devem reconstruir exatamente `numero`, sem ambiguidade de alinhamento.
- Em `valor_algarismo` e `compor`, a resposta deve ser armazenada como decimal, sem zeros à direita desnecessários.
- `parameters.numero` e `parameters.valor_posicional` devem ser números decimais exatos.

### Distratores

Para `valor_algarismo`:

- Multiplicar ou dividir o valor posicional por 10.
- Usar o algarismo como valor absoluto, sem considerar a posição.
- Trocar décimos por centésimos ou centésimos por milésimos.
- Usar a parte inteira em vez da parte decimal.

Para `decompor`:

- Desalinhar uma parcela, como trocar `0,07` por `0,7`.
- Omitir um zero intermediário.
- Concatenar algarismos em vez de somar parcelas.
- Somar ou subtrair uma unidade de uma casa.
- Incluir uma parcela com valor zero.

Para `compor`:

- Desalinhar uma parte, como trocar `0,07` por `0,7`.
- Omitir um zero intermediário.
- Concatenar algarismos em vez de somar partes.
- Somar ou subtrair uma unidade de uma casa.
- Incluir uma parte com valor zero.

Os distratores devem ser decimais finitos, não negativos, distintos entre si e diferentes da resposta. Em `decompor`, cada distrator é uma lista de parcelas; em `valor_algarismo` e `compor`, cada distrator é um decimal.

### Explicação (template)

Para `valor_algarismo`:

> No número `{numero}`, o algarismo `{digito}` ocupa a casa dos `{posicao}`. Como cada `{posicao}` vale `{valor_da_casa}`, o valor posicional é `{digito} × {valor_da_casa} = {valor_posicional}`.

Para `decompor`:

> Separe o número por posição: `{numero} = {termo_1} + {termo_2} + ... + {termo_n}`. Os termos mostram o valor de cada algarismo conforme sua posição.

Para `compor`:

> Alinhe as partes pela vírgula e some: `{termo_1} + {termo_2} + ... + {termo_n} = {numero}`. Zeros intermediários precisam ser mantidos para não deslocar as casas.

### Exemplos por nível

- **Inicial:** em `4,7`, o algarismo `7` vale `0,7`; a decomposição de `3,5` é `[3; 0,5]`.
- **Básico:** em `12,34`, o algarismo `3` vale `0,3`; a decomposição de `12,34` é `[10; 2; 0,3; 0,04]`.
- **Intermediário:** em `305,072`, o algarismo `7` vale `0,07`; a decomposição de `305,072` é `[300; 5; 0,07; 0,002]`.
- **Avançado:** em `0,406`, o algarismo `6` vale `0,006`; a decomposição de `0,406` é `[0,4; 0,006]`.
- **Superior:** em `20.080,0305`, o algarismo `3` vale `0,03`; a decomposição é `[20.000; 80; 0,03; 0,0005]`.

---

### 4.2. GER-DEC-002 — Comparação de decimais

**Habilidade:** Números decimais (`rel.decimais`).

**Objetivo:** desenvolver a capacidade de comparar decimais usando valor posicional, alinhamento de casas e ordem de grandeza, sem depender do número de algarismos após a vírgula.

### Estratégias estimuladas

- Comparar primeiro a parte inteira.
- Comparar décimos, centésimos e milésimos em ordem.
- Completar casas com zeros à direita para alinhar a comparação.
- Perceber que mais algarismos após a vírgula não significam necessariamente um número maior.
- Identificar o maior ou o menor valor em um conjunto.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                                                         |
| -------------------- | ------- | --------------------------------------------------------------------------------- |
| `alvo`               | enum    | `maior` ou `menor`.                                                               |
| `criterio`           | enum    | `parte_inteira`, `decimos`, `centesimos`, `casas_diferentes` ou `zeros_internos`. |
| `decimais`           | lista   | Quatro decimais candidatos.                                                       |
| `resposta`           | decimal | Decimal vencedor.                                                                 |
| `max_inteiros`       | inteiro | Limite superior da parte inteira.                                                 |
| `min_casas_decimais` | inteiro | Mínimo de casas decimais no nível.                                                |
| `max_casas_decimais` | inteiro | Máximo de casas decimais no nível.                                                |

### Faixas por nível

| Nível           | candidatos | parte inteira | casas decimais | critério                               |
| --------------- | ---------- | ------------- | -------------- | -------------------------------------- |
| `inicial`       | 4          | 0–9           | 1              | `parte_inteira` ou `decimos`           |
| `basico`        | 4          | 0–99          | 1–2            | `decimos` ou `centesimos`              |
| `intermediario` | 4          | 0–999         | 2–3            | `casas_diferentes` ou `zeros_internos` |
| `avancado`      | 4          | 0–9999        | 2–3            | todos                                  |
| `superior`      | 4          | 0–99999       | 3–4            | todos, com valores próximos            |

Observações:

- Sempre são apresentados exatamente quatro decimais.
- Os quatro valores devem ser numericamente distintos; não pode haver empates.
- O maior e o menor devem ser únicos.
- Em `parte_inteira`, os candidatos devem ter partes inteiras diferentes.
- Em `decimos` ou `centesimos`, os candidatos devem ter a mesma parte inteira e diferir na casa indicada.
- Em `casas_diferentes`, os candidatos não podem ter todos a mesma quantidade de casas decimais.
- Em `zeros_internos`, pelo menos um candidato deve ter um zero entre algarismos não nulos ou imediatamente após a vírgula.
- Não gerar representações equivalentes, como `0,5` e `0,50`.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `alvo` e `criterio` entre os permitidos no nível.
3. Gerar quatro decimais candidatos de acordo com o critério:
   - `parte_inteira`: variar a parte inteira;
   - `decimos`: manter a parte inteira e variar os décimos;
   - `centesimos`: manter a parte inteira e os décimos, variando os centésimos;
   - `casas_diferentes`: variar a quantidade de casas entre os candidatos;
   - `zeros_internos`: incluir zeros intermediários sem criar equivalências.
4. Converter cada candidato para inteiro escalonado e verificar se há quatro valores distintos.
5. Verificar se existe um único maior e um único menor.
6. Definir a resposta conforme `alvo`.
7. Embaralhar os candidatos para o enunciado.
8. Montar a explicação comparando parte inteira, décimos, centésimos e demais casas.
9. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Todos os candidatos devem ser decimais finitos e não negativos.
- Deve haver exatamente quatro candidatos.
- Os quatro valores devem ser distintos.
- A resposta deve ser exatamente um dos candidatos.
- O maior e o menor devem ser únicos; não pode haver empate.
- A comparação deve ser feita por inteiros escalonados, sem ponto flutuante.
- Quando o critério exigir mesma parte inteira, todos os candidatos devem ter a mesma parte inteira.
- Em `casas_diferentes`, nem todos os candidatos podem ter a mesma quantidade de casas.
- Em `zeros_internos`, pelo menos um candidato deve conter zero intermediário.
- Nenhum candidato pode ter zero à direita da parte decimal.

### Distratores

- Os três candidatos que não são a resposta.
- Não usar valores equivalentes à resposta, mesmo com quantidade diferente de casas.
- Não usar o mesmo valor repetido com representações diferentes.

### Explicação (template)

> Alinhe os decimais pela vírgula e complete com zeros à direita quando necessário. Compare primeiro a parte inteira; se forem iguais, compare os décimos; depois os centésimos; e assim por diante. Nesse conjunto, o maior valor é `{maior}` e o menor é `{menor}`. Como o alvo é `{alvo}`, a resposta é `{resposta}`.

### Exemplos por nível

- **Inicial:** qual é o maior: `0,7`, `0,3`, `0,9`, `0,5`? Resposta: `0,9`.
- **Básico:** qual é o menor: `2,35`, `2,53`, `2,03`, `2,05`? Resposta: `2,03`.
- **Intermediário:** qual é o maior: `4,5`, `4,45`, `4,405`, `4,54`? Resposta: `4,54`.
- **Avançado:** qual é o menor: `12,08`, `12,8`, `12,008`, `12,808`? Resposta: `12,008`.
- **Superior:** qual é o maior: `0,909`, `0,991`, `0,099`, `0,9009`? Resposta: `0,991`.

---

### 4.3. GER-DEC-003 — Adição e subtração de decimais

**Habilidade:** Números decimais (`rel.decimais`).

**Objetivo:** desenvolver a capacidade de somar e subtrair decimais, alinhando corretamente a vírgula, completando casas com zeros e realizando reagrupamentos entre posições.

### Estratégias estimuladas

- Alinhar os números pela vírgula.
- Completar com zeros à direita para igualar as casas decimais.
- Somar ou subtrair como se fossem inteiros e recolocar a vírgula.
- Compreender o transporte e o empréstimo entre casas decimais.
- Verificar a plausibilidade do resultado pela ordem de grandeza.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                     |
| -------------------- | ------- | --------------------------------------------- |
| `tipo`               | enum    | `adicao` ou `subtracao`.                      |
| `parcelas`           | lista   | Parcelas da adição.                           |
| `minuendo`           | decimal | Minuendo da subtração.                        |
| `subtraendo`         | decimal | Subtraendo da subtração.                      |
| `resultado`          | decimal | Resultado da operação.                        |
| `casas_decimais`     | inteiro | Maior quantidade de casas entre os operandos. |
| `max_inteiros`       | inteiro | Limite superior da parte inteira.             |
| `max_casas_decimais` | inteiro | Limite máximo de casas decimais no nível.     |
| `max_resultado`      | inteiro | Limite superior do resultado.                 |
| `max_parcelas`       | inteiro | Quantidade máxima de parcelas na adição.      |
| `max_reagrupamentos` | inteiro | Quantidade máxima de reagrupamentos.          |

### Faixas por nível

| Nível           | tipo               | operandos | parte inteira | casas decimais | resultado máx. | reagrupamentos |
| --------------- | ------------------ | --------- | ------------- | -------------- | -------------- | -------------- |
| `inicial`       | adição e subtração | 2         | 0–9           | 1              | 20             | 0–1            |
| `basico`        | adição e subtração | 2         | 0–99          | 1–2            | 100            | 0–1            |
| `intermediario` | adição e subtração | 2–3       | 0–999         | 2–3            | 1.000          | 0–2            |
| `avancado`      | adição e subtração | 2–4       | 0–9.999       | 3              | 10.000         | 0–3            |
| `superior`      | adição e subtração | 2–5       | 0–99.999      | 3–4            | 100.000        | 0–4            |

Observações:

- Na adição, pode haver mais de duas parcelas a partir de `intermediario`.
- Na subtração, há sempre dois operandos e o resultado nunca é negativo.
- As parcelas podem ter quantidades diferentes de casas decimais para exigir alinhamento.
- Pelo menos um operando deve ter parte decimal não nula.
- O resultado pode ser inteiro após a operação, mas deve ser armazenado como decimal.
- Não gerar operandos com zero à direita da parte decimal.
- Evitar somas triviais com zero ou com apenas uma parcela.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo`.
3. Sortear `casas_decimais` dentro da faixa.
4. Se `tipo = "adicao"`:
   1. Sortear a quantidade de parcelas.
   2. Gerar cada parcela com parte inteira dentro da faixa e até `casas_decimais` casas.
   3. Garantir que pelo menos uma parcela tenha parte decimal não nula.
   4. Calcular o resultado com inteiros escalonados.
   5. Verificar se o resultado respeita `max_resultado` e `max_reagrupamentos`.
5. Se `tipo = "subtracao"`:
   1. Gerar `minuendo` e `subtraendo` com até `casas_decimais` casas.
   2. Garantir `minuendo >= subtraendo` e resultado não negativo.
   3. Calcular o resultado com inteiros escalonados.
   4. Verificar se o resultado respeita `max_resultado` e `max_reagrupamentos`.
6. Montar o enunciado, a resposta e a explicação.
7. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Todos os operandos devem ser decimais finitos e não negativos.
- O resultado deve ser finito, não negativo e menor ou igual a `max_resultado`.
- Na subtração, `minuendo >= subtraendo`.
- A quantidade de casas do resultado não pode ultrapassar `max_casas_decimais` do nível.
- O resultado deve ser exatamente a soma ou a diferença dos operandos.
- O número de reagrupamentos deve respeitar `max_reagrupamentos`.
- Pelo menos um operando deve ter parte decimal não nula.
- Não gerar resultado zero na adição nem na subtração, salvo se o nível permitir explicitamente; nesta versão, evitar zero.
- A resposta deve ser armazenada como decimal, sem zeros à direita desnecessários.

### Distratores

- Não alinhar a vírgula e tratar os números como inteiros.
- Errar a posição da vírgula no resultado.
- Esquecer um transporte ou empréstimo.
- Somar quando a operação é subtração, ou vice-versa.
- Errar uma casa decimal, como `1,25` em vez de `1,35`.
- Omitir o zero intermediário em resultados como `2,05`.
- Usar o complemento ou o valor absoluto da diferença.

Os distratores devem ser decimais finitos, não negativos, distintos entre si e diferentes da resposta.

### Explicação (template)

Para adição:

> Alinhe as parcelas pela vírgula e complete com zeros à direita quando necessário. Some como se fossem inteiros e coloque a vírgula no resultado na mesma posição: `{parcela_1} + {parcela_2} + ... = {resultado}`.

Para subtração:

> Alinhe minuendo e subtraendo pela vírgula, complete com zeros e subtraia casa por casa. O resultado é `{minuendo} − {subtraendo} = {resultado}`.

### Exemplos por nível

- **Inicial:** `3,5 + 2,4 = 5,9`; `7,8 − 2,5 = 5,3`.
- **Básico:** `12,35 + 4,8 = 17,15`; `30,2 − 7,45 = 22,75`.
- **Intermediário:** `105,07 + 8,9 + 0,35 = 114,32`; `200,4 − 35,75 = 164,65`.
- **Avançado:** `1.204,305 + 76,8 + 9,045 = 1.290,15`; `5.000,2 − 1.245,375 = 3.754,825`.
- **Superior:** `12.345,6075 + 890,25 + 7,0425 = 13.242,9`; `40.000,05 − 12.345,675 = 27.654,375`.

---

### 4.4. GER-DEC-004 — Multiplicação e divisão por potências de 10

**Habilidade:** Números decimais (`rel.decimais`).

**Objetivo:** desenvolver a compreensão de que multiplicar ou dividir por `10`, `100`, `1000` ou `10000` desloca a vírgula, alterando a ordem de grandeza sem mudar os algarismos significativos.

### Estratégias estimuladas

- Deslocar a vírgula para a direita na multiplicação.
- Deslocar a vírgula para a esquerda na divisão.
- Completar com zeros quando faltam casas.
- Relacionar o deslocamento à quantidade de zeros da potência.
- Perceber que o valor aumenta ou diminui por um fator de 10, 100, 1000 ou 10000.

### Parâmetros de geração

| Parâmetro                  | Tipo    | Descrição                                     |
| -------------------------- | ------- | --------------------------------------------- |
| `tipo`                     | enum    | `multiplicacao` ou `divisao`.                 |
| `potencia`                 | inteiro | Expoente da potência de 10: 1, 2, 3 ou 4.     |
| `fator`                    | inteiro | Valor da potência: 10, 100, 1000 ou 10000.    |
| `operando`                 | decimal | Número decimal de entrada.                    |
| `resultado`                | decimal | Resultado da operação.                        |
| `casas_decimais_operando`  | inteiro | Casas decimais do operando.                   |
| `casas_decimais_resultado` | inteiro | Casas decimais do resultado.                  |
| `deslocamento`             | inteiro | Quantidade de casas deslocadas.               |
| `max_inteiros`             | inteiro | Limite superior da parte inteira do operando. |
| `max_casas_decimais`       | inteiro | Limite de casas decimais no nível.            |

### Faixas por nível

| Nível           | tipo                    | potência | parte inteira | casas decimais (máx.) | resultado máx. |
| --------------- | ----------------------- | -------- | ------------- | --------------------- | -------------- |
| `inicial`       | multiplicação           | 1        | 0–9           | 1                     | 99             |
| `basico`        | multiplicação e divisão | 1–2      | 0–99          | 2                     | 9.900          |
| `intermediario` | multiplicação e divisão | 1–3      | 0–999         | 3                     | 999.000        |
| `avancado`      | multiplicação e divisão | 1–4      | 0–9.999       | 4                     | 99.990.000     |
| `superior`      | multiplicação e divisão | 1–4      | 0–99.999      | 4                     | 999.990.000    |

Observações:

- Na divisão, o resultado pode ter mais casas decimais que o operando, mas nunca pode ser uma dízima periódica.
- O operando deve ter pelo menos uma casa decimal e no máximo o limite de casas do nível.
- Na divisão, a potência deve ser escolhida de modo que o resultado não ultrapasse o limite de casas; se não couber, rejeitar e retentar.
- O resultado pode ser inteiro após o deslocamento.
- Não gerar operações triviais com operando zero.
- O fator deve ser sempre uma potência de 10.
- O resultado deve ser exato e finito.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` e `potencia`.
3. Calcular `fator = 10^potencia`.
4. Sortear `operando` com parte inteira e casas decimais dentro da faixa.
5. Se `tipo = "multiplicacao"`:
   1. Deslocar a vírgula `potencia` casas para a direita.
   2. Completar com zeros à direita quando necessário.
   3. Calcular o resultado com inteiros escalonados.
6. Se `tipo = "divisao"`:
   1. Deslocar a vírgula `potencia` casas para a esquerda.
   2. Completar com zeros à esquerda quando necessário.
   3. Calcular o resultado com inteiros escalonados.
   4. Se o resultado tiver mais casas decimais que o limite do nível, rejeitar e retentar.
7. Verificar se o resultado é finito, não negativo e respeita o limite do nível.
8. Montar o enunciado, a resposta e a explicação.
9. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- O operando deve ser decimal finito, não negativo e ter pelo menos uma casa decimal.
- O fator deve ser `10`, `100`, `1000` ou `10000`.
- O resultado deve ser exatamente `operando × fator` ou `operando ÷ fator`.
- O resultado deve ser finito e não negativo.
- O resultado não pode ultrapassar o limite do nível.
- A quantidade de casas decimais do resultado deve respeitar `max_casas_decimais`.
- Não gerar dízimas periódicas.
- O deslocamento deve corresponder ao número de zeros do fator.
- A resposta deve ser armazenada como decimal, sem zeros à direita desnecessários.

### Distratores

- Deslocar a vírgula na direção errada.
- Deslocar uma casa a mais ou a menos.
- Acrescentar zeros sem deslocar a vírgula.
- Manter a vírgula na posição original.
- Errar o fator por uma potência de 10.
- Trocar multiplicação por divisão, ou vice-versa.
- Esquecer de completar com zeros ao ultrapassar a parte inteira ou decimal.

Os distratores devem ser decimais finitos, não negativos, distintos entre si e diferentes da resposta.

### Explicação (template)

Para multiplicação:

> Multiplicar por `{fator}` desloca a vírgula `{potencia}` casas para a direita. Em `{operando}`, a vírgula passa a ficar depois de `{deslocamento}` casas, resultando em `{resultado}`.

Para divisão:

> Dividir por `{fator}` desloca a vírgula `{potencia}` casas para a esquerda. Em `{operando}`, a vírgula passa a ficar antes de `{deslocamento}` casas, resultando em `{resultado}`.

### Exemplos por nível

- **Inicial:** `3,5 × 10 = 35`.
- **Básico:** `2,45 × 100 = 245`; `38,5 ÷ 10 = 3,85`.
- **Intermediário:** `0,625 × 1000 = 625`; `47,5 ÷ 100 = 0,475`.
- **Avançado:** `12,345 × 1000 = 12.345`; `80,4 ÷ 1000 = 0,0804`.
- **Superior:** `0,0305 × 10000 = 305`; `250,5 ÷ 1000 = 0,2505`.

---

### 4.5. GER-DEC-005 — Conversão entre frações e decimais

**Habilidade:** Números decimais (`rel.decimais`).

**Objetivo:** desenvolver a compreensão de que frações e decimais são representações diferentes de um mesmo valor, com foco em frações decimais e frações equivalentes que geram decimais finitos.

### Estratégias estimuladas

- Reconhecer que `1/10 = 0,1`, `1/100 = 0,01` e `1/1000 = 0,001`.
- Converter frações decimais em decimais pela posição dos algarismos.
- Ampliar frações para obter denominador `10`, `100` ou `1000`.
- Converter decimais finitos em frações com denominador potência de 10.
- Simplificar a fração obtida até a forma irredutível.
- Verificar a equivalência por multiplicação ou divisão.

### Parâmetros de geração

| Parâmetro            | Tipo    | Descrição                                                |
| -------------------- | ------- | -------------------------------------------------------- |
| `tipo`               | enum    | `fracao_para_decimal` ou `decimal_para_fracao`.          |
| `numerador`          | inteiro | Numerador da fração.                                     |
| `denominador`        | inteiro | Denominador da fração.                                   |
| `decimal`            | decimal | Decimal usado na conversão.                              |
| `casas_decimais`     | inteiro | Quantidade de casas decimais do decimal.                 |
| `fracao`             | string  | Fração no formato `"a/b"`, quando a resposta for fração. |
| `forma_esperada`     | enum    | `irredutivel` para respostas em fração.                  |
| `max_denominador`    | inteiro | Limite superior do denominador.                          |
| `max_casas_decimais` | inteiro | Limite de casas decimais no nível.                       |

### Faixas por nível

| Nível           | tipo                | denominador                     | casas decimais | parte inteira | forma da resposta |
| --------------- | ------------------- | ------------------------------- | -------------- | ------------- | ----------------- |
| `inicial`       | fração para decimal | 10, 100                         | 1–2            | 0–9           | decimal           |
| `basico`        | fração para decimal | 10, 100, 1000                   | 1–3            | 0–99          | decimal           |
| `intermediario` | ambas               | 2, 4, 5, 8, 10, 20, 25, 50, 100 | 2–3            | 0–999         | decimal ou fração |
| `avancado`      | ambas               | até 1.000                       | 3–4            | 0–9.999       | decimal ou fração |
| `superior`      | ambas               | até 1.000                       | 3–4            | 0–99.999      | decimal ou fração |

Observações:

- Em `fracao_para_decimal`, o denominador deve gerar decimal finito. Isso ocorre quando, após simplificação, o denominador tem apenas fatores primos 2 e 5.
- Em `decimal_para_fracao`, o decimal é escrito como `(decimal × 10^casas) / 10^casas` e depois simplificado até a forma irredutível.
- A fração resposta deve estar na forma irredutível e com denominador positivo.
- Não gerar frações que representem números inteiros.
- Não gerar dízimas periódicas.
- Não usar porcentagens nesta versão.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `tipo` entre os tipos permitidos no nível.
3. Se `tipo = "fracao_para_decimal"`:
   1. Sortear um denominador permitido que gere decimal finito.
   2. Sortear um numerador positivo que não seja múltiplo do denominador.
   3. Simplificar a fração para verificar a forma irredutível.
   4. Calcular o decimal exato por inteiros escalonados.
   5. Verificar se a quantidade de casas decimais respeita o nível.
   6. A resposta é o decimal.
4. Se `tipo = "decimal_para_fracao"`:
   1. Sortear um decimal finito e não negativo com `casas_decimais` dentro da faixa.
   2. Escrever o decimal como `numerador / 10^casas_decimais`.
   3. Simplificar a fração até a forma irredutível.
   4. Verificar se o denominador simplificado respeita `max_denominador`.
   5. A resposta é a fração irredutível no formato `"a/b"`.
5. Montar o enunciado, a resposta e a explicação.
6. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- O decimal deve ser finito e não negativo.
- A quantidade de casas decimais deve respeitar `max_casas_decimais`.
- Em `fracao_para_decimal`, o denominador deve gerar decimal finito.
- Em `fracao_para_decimal`, a resposta deve ser exatamente o valor da fração.
- Em `decimal_para_fracao`, a fração resposta deve ser exatamente equivalente ao decimal.
- A fração resposta deve ser irredutível e ter denominador positivo.
- A fração não pode representar um número inteiro.
- Não gerar dízimas periódicas.
- `parameters.forma_esperada` deve ser `"irredutivel"` quando a resposta for fração.
- `accepted_answers` deve ficar vazio; a equivalência de frações é matemática.

### Distratores

Para `fracao_para_decimal`:

- Errar a posição da vírgula.
- Usar o denominador como parte decimal.
- Inverter numerador e denominador.
- Arredondar o resultado.
- Multiplicar ou dividir por 10 a mais ou a menos.

Para `decimal_para_fracao`:

- Usar denominador que não é potência de 10.
- Não simplificar a fração.
- Inverter numerador e denominador.
- Errar a quantidade de zeros do denominador.
- Usar o decimal como numerador sem escalonar.

Os distratores devem ser matematicamente diferentes da resposta. Em respostas fracionárias, nenhum distrator pode ser equivalente à resposta.

### Explicação (template)

Para `fracao_para_decimal`:

> A fração `{numerador}/{denominador}` pode ser escrita com denominador `{potencia_de_10}`: `{numerador_escalonado}/{potencia_de_10}`. Isso corresponde a `{decimal}`.

Para `decimal_para_fracao`:

> O decimal `{decimal}` tem `{casas_decimais}` casas, então pode ser escrito como `{numerador}/{potencia_de_10}`. Dividindo numerador e denominador por `{mdc}`, obtemos `{fracao_irredutivel}`.

### Exemplos por nível

- **Inicial:** `7/10 = 0,7`; `25/100 = 0,25`.
- **Básico:** `3/1000 = 0,003`; `125/100 = 1,25`.
- **Intermediário:** `3/4 = 0,75`; `0,6 = 3/5`.
- **Avançado:** `7/8 = 0,875`; `0,125 = 1/8`.
- **Superior:** `13/40 = 0,325`; `2,05 = 41/20`.

---

## 5. Dificuldade

A dificuldade efetiva de cada exercício é calculada pelas mesmas sete dimensões dos demais geradores:

| Dimensão        | Descrição                                                                               |
| --------------- | --------------------------------------------------------------------------------------- |
| `magnitude`     | Tamanho dos números e quantidade de algarismos significativos.                          |
| `estrutura`     | Complexidade da representação, como zeros internos, casas diferentes ou potência de 10. |
| `etapas`        | Quantidade de passos mentais necessários.                                               |
| `reagrupamento` | Transportes, empréstimos ou deslocamentos de vírgula.                                   |
| `familiaridade` | Quão comum é o tipo de exercício no nível.                                              |
| `flexibilidade` | Necessidade de escolher entre estratégias, como alinhar, completar zeros ou deslocar.   |
| `dependencias`  | Conhecimentos prévios exigidos, como valor posicional e operações básicas.              |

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

Para decimais, a dimensão `magnitude` deve considerar o número de algarismos significativos, e não apenas o valor absoluto. Uma forma estável é calcular a magnitude sobre o inteiro equivalente sem separador: `0,125` é tratado como `125`; `12,5` também é tratado como `125`. Assim, mais casas e mais algarismos aumentam a magnitude de forma controlada.

### Diretrizes por gerador

- **GER-DEC-001:** a dificuldade cresce com a quantidade de casas, zeros internos, parte inteira zero e necessidade de identificar posições menos comuns.
- **GER-DEC-002:** a dificuldade cresce com a proximidade entre os valores, a diferença na quantidade de casas e a presença de zeros internos que induzem a erro.
- **GER-DEC-003:** a dificuldade cresce com o número de operandos, a diferença de casas entre eles, o número de reagrupamentos e a presença de zeros.
- **GER-DEC-004:** a dificuldade cresce com o expoente da potência, a necessidade de completar zeros e a mudança de ordem de grandeza.
- **GER-DEC-005:** a dificuldade cresce com o tamanho do denominador, a necessidade de simplificar, a quantidade de casas e a alternância entre as duas direções de conversão.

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
- A aritmética com decimais deve usar inteiros escalonados e uma implementação estável, sem depender de ponto flutuante para decidir a resposta.

---

## 7. Regras gerais de geração e validação

Todos os geradores devem respeitar as seguintes regras:

1. **Validade matemática:** todo exercício precisa possuir uma resposta correta e verificável.
2. **Objetivo cognitivo:** cada exercício deve ter uma habilidade e uma finalidade de aprendizagem identificáveis.
3. **Controle de dificuldade:** os parâmetros devem respeitar o nível solicitado e as faixas correspondentes.
4. **Variedade:** evitar repetição excessiva de estruturas numéricas. Manter uma janela configurável (padrão 20 exercícios) e rejeitar estrutura já usada nessa janela quando houver alternativa.
5. **Equivalência:** aceitar diferentes representações decimais matematicamente válidas, como `0,5` e `0,50`; em `term_set`, aceitar a mesma decomposição em outra ordem.
6. **Consistência:** exercícios equivalentes em complexidade devem apresentar dificuldades semelhantes.
7. **Independência:** os geradores não devem controlar o progresso do jogador nem decidir qual exercício será apresentado.
8. **Reprodutibilidade:** seguir o contrato de semente da seção 6.
9. **Distratores:** todo exercício deve ter distratores plausíveis, derivados de erros comuns, nunca iguais à resposta correta nem triviais.
10. **Limite de rejeição:** cada geração pode tentar no máximo `max_attempts` (padrão 100). Se esgotar, o motor deve receber um erro estruturado, e não um exercício inválido.
11. **Enunciado:** o `statement` deve ser claro, em português do Brasil, e não pode revelar a resposta nem a estratégia.
12. **Isolamento de responsabilidades:** o gerador produz a instância; normalização, pontuação, adaptação e exibição pertencem a outros componentes.

### Regras específicas de decimais

- Todo decimal gerado deve ser finito e não negativo.
- A quantidade de casas decimais não pode ultrapassar 4.
- A parte inteira e a parte decimal devem ser tratadas separadamente apenas na geração; os cálculos devem usar inteiros escalonados.
- Não gerar zeros à direita da parte decimal.
- Não gerar decimais que representem dízimas periódicas.
- Não gerar números mistos, notação científica ou porcentagens.
- Em `GER-DEC-002`, os quatro candidatos devem ter valores distintos e não pode haver empate entre o maior e o segundo maior, nem entre o menor e o segundo menor.
- Em `GER-DEC-003`, o resultado da subtração nunca pode ser negativo.
- Em `GER-DEC-004`, o fator deve ser sempre uma potência de 10.
- Em `GER-DEC-005`, a fração resposta deve ser irredutível e a conversão deve ser exata.
- Comparações e validações devem usar inteiros escalonados; não usar ponto flutuante para decidir a resposta.

---

## 8. Contrato de saída dos geradores

Cada gerador deverá produzir uma instância estruturada de exercício compatível com a tabela abaixo. A estrutura definitiva poderá ser adaptada durante a implementação do motor, mas estes campos são o mínimo esperado.

| Campo              | Tipo                    | Obrigatório | Descrição                                                                                                               |
| ------------------ | ----------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| `exercise_id`      | string                  | sim         | Identificador único da instância.                                                                                       |
| `generator_id`     | string                  | sim         | Identificador do gerador (`GER-DEC-00x`).                                                                               |
| `skill_id`         | string                  | sim         | Habilidade principal exercitada (`rel.decimais`).                                                                       |
| `challenge_type`   | string                  | sim         | Tipo de desafio; nesta versão, `conta_direta`.                                                                          |
| `level`            | string                  | sim         | Nível nominal solicitado (`inicial` a `superior`).                                                                      |
| `parameters`       | objeto                  | sim         | Parâmetros efetivamente usados na geração.                                                                              |
| `difficulty`       | objeto                  | sim         | `level`, `dimensions` e `score` conforme a seção 5.                                                                     |
| `statement`        | string                  | sim         | Enunciado apresentado ao jogador.                                                                                       |
| `answer_type`      | string                  | sim         | `decimal`, `fraction` ou `term_set` nesta versão.                                                                       |
| `expected_answer`  | número, string ou lista | sim         | Resposta correta; string `"a/b"` quando `answer_type = "fraction"`; lista de números quando `answer_type = "term_set"`. |
| `accepted_answers` | lista                   | não         | Outras respostas equivalentes aceitas; normalmente vazia.                                                               |
| `distractors`      | lista                   | sim         | Alternativas erradas plausíveis.                                                                                        |
| `explanation`      | string                  | sim         | Estratégia de resolução.                                                                                                |
| `seed`             | inteiro                 | sim         | Semente usada na geração.                                                                                               |
| `metadata`         | objeto                  | não         | Dados auxiliares, como `sequence_index`.                                                                                |

### Exemplo de instância

```json
{
	"exercise_id": "ex_dec3a1",
	"generator_id": "GER-DEC-003",
	"skill_id": "rel.decimais",
	"challenge_type": "conta_direta",
	"level": "intermediario",
	"parameters": {
		"tipo": "adicao",
		"parcelas": [105.07, 8.9, 0.35],
		"resultado": 114.32,
		"casas_decimais": 2,
		"max_inteiros": 999,
		"max_resultado": 1000,
		"max_parcelas": 3,
		"max_reagrupamentos": 2
	},
	"difficulty": {
		"level": "intermediario",
		"dimensions": {
			"magnitude": 3,
			"estrutura": 3,
			"etapas": 3,
			"reagrupamento": 2,
			"familiaridade": 3,
			"flexibilidade": 2,
			"dependencias": 2
		},
		"score": 3
	},
	"statement": "Quanto é 105,07 + 8,9 + 0,35?",
	"answer_type": "decimal",
	"expected_answer": 114.32,
	"accepted_answers": [],
	"distractors": [114.23, 105.97, 114.42],
	"explanation": "Alinhe as parcelas pela vírgula e complete com zeros: 105,07 + 8,90 + 0,35 = 114,32.",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

O exemplo acima é ilustrativo. O motor pode acrescentar campos, desde que preserve os existentes e mantenha a compatibilidade das versões anteriores.

---

## 9. Evolução prevista

Os geradores desta especificação cobrem a base da habilidade **Números decimais**. Versões futuras podem acrescentar:

- **Multiplicação e divisão entre decimais arbitrários:** `0,3 × 0,4`, `1,25 ÷ 0,5` e estimativa de quociente.
- **Arredondamento:** arredondar para a unidade, décimo, centésimo ou milésimo.
- **Estimativa com decimais:** aproximar resultados e avaliar a plausibilidade.
- **Reta numérica:** localizar, comparar e ordenar decimais em uma reta.
- **Ordenação completa:** ordenar três ou mais decimais em vez de apenas identificar o maior ou o menor.
- **Dízimas periódicas:** reconhecer e representar dízimas simples e compostas.
- **Notação científica:** converter entre notação decimal e científica.
- **Porcentagens:** converter entre decimal, fração e porcentagem.
- **Contextos quantitativos:** dinheiro, medidas, preço por unidade e comparação de grandezas.

Essas extensões devem reutilizar o contrato de saída, o modelo de dificuldade e o contrato de semente definidos neste documento, acrescentando novos `generator_id` e novas regras específicas.
