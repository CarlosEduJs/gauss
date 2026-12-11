# Gauss — Especificação dos Geradores de Comparação de Grandezas

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da habilidade **Comparação de grandezas**, da área de **Relações numéricas**.

O propósito dessa habilidade é desenvolver a capacidade de comparar, ordenar e reconhecer equivalências entre valores numéricos expressos em **representações diferentes** (inteiros, frações, decimais e porcentagens), estimulando:

- leitura e interpretação de números em diferentes formatos na mesma situação;
- conversão mental entre fração, decimal e porcentagem para viabilizar a comparação;
- uso de pontos de referência (`0`, `1/2` = `0,5` = `50%`, `1` = `100%`, `1/4` = `0,25` = `25%`);
- comparação por valor exato (produtos cruzados ou alinhamento de casas decimais), evitando comparações superficiais pelo tamanho dos algarismos;
- percepção de equivalência entre representações distintas do mesmo valor.

Os exercícios devem priorizar a escolha da estratégia de comparação mais conveniente (converter tudo para decimal, tudo para porcentagem, comparar com `1/2` ou usar produtos cruzados), em vez de cálculos mecânicos longos.

Cada gerador deverá produzir exercícios variados, parametrizados e compatíveis com o nível de dificuldade estabelecido pelo sistema.

> **Escopo desta versão:** os geradores aqui especificados produzem apenas exercícios do tipo **conta direta**, com valores positivos finitos (inteiros, frações próprias ou impróprias simples, decimais finitos com até 4 casas e porcentagens entre `1%` e `200%` conforme o nível), sem unidades de medida físicas nem números negativos. Comparações de preços por unidade, medidas com conversão de unidades e variação percentual pertencem a especificações próprias.

---

## 2. Convenções e identificadores

Esta seção fixa os nomes, tipos e formatos compartilhados por todos os geradores de comparação de grandezas. A implementação do motor deve usar exatamente estes identificadores, para que o seletor, o modelo do jogador e o relatório pessoal possam se referir aos exercícios de forma consistente.

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                                  | skill_id                      |
| ----------- | ------------------------------------------- | ----------------------------- |
| GER-CMP-001 | Comparação entre representações mistas      | `rel.comparacao-de-grandezas` |
| GER-CMP-002 | Relação de ordem entre duas representações  | `rel.comparacao-de-grandezas` |
| GER-CMP-003 | Equivalência entre representações distintas | `rel.comparacao-de-grandezas` |

Os três geradores trabalham a mesma habilidade canônica, **Comparação de grandezas**, definida em `docs/habilidades.md` e relacionada em `docs/pre-requisitos-e-relacoes.md`. Eles representam recortes cognitivos diferentes dentro dessa habilidade:

- **GER-CMP-001:** identificar o maior ou o menor valor entre quatro grandezas em representações mistas;
- **GER-CMP-002:** determinar a relação de ordem (`<`, `>` ou `=`) entre dois valores em representações diferentes;
- **GER-CMP-003:** identificar, entre quatro opções em formatos variados, qual representação equivale exatamente a um valor de referência dado em outro formato.

O `skill_id` segue o padrão `rel.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços. A área é **Relações numéricas**; por isso o prefixo é `rel.`.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                                                                                   |
| --------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `inicial`       | 1      | Introdução com inteiros, metades, quartos e décimos simples bem separados.                                                              |
| `basico`        | 2      | Prática com frações simples, decimais de até 2 casas e porcentagens múltiplas de 5 ou 10.                                               |
| `intermediario` | 3      | Mistura de frações, decimais e porcentagens com valores mais próximos e inclusão de valores maiores que 1.                              |
| `avancado`      | 4      | Frações não decimais (ex.: `3/7`, `2/3`), decimais até 3 casas e porcentagens com 1 casa decimal.                                       |
| `superior`      | 5      | Valores muito próximos em três ou quatro representações simultâneas, exigindo cálculo exato por produtos cruzados ou conversão precisa. |

O nível nominal é uma **entrada** do gerador: ele determina as faixas de parâmetros. A dificuldade efetiva do exercício é calculada a partir das dimensões descritas na seção 5 e pode divergir do nível nominal.

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):**

| challenge_type | Descrição                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------- |
| `conta_direta` | O jogador resolve uma pergunta explícita de comparação, relação de ordem ou equivalência entre representações. |

**Tipos de resposta:**

| answer_type         | expected_answer                                                                       | accepted_answers                                                                    |
| ------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `representation`    | String formatada da representação vencedora (ex.: `"3/4"`, `"0,75"`, `"75%"`, `"2"`). | Normalmente vazio; a comparação é feita pelo valor racional exato da representação. |
| `comparison_symbol` | Um dos símbolos `"<"`, `">"` ou `"="`.                                                | Normalmente vazio.                                                                  |

Os tipos `representation` e `comparison_symbol` são extensões necessárias ao contrato compartilhado dos geradores.

- `representation` aceita entradas em qualquer formato numérico válido (inteiro, decimal com vírgula ou ponto, fração `a/b` ou porcentagem `p%`) e compara pelo valor racional exato (`numerador × denominador_esperado === numerador_esperado × denominador`), evitando ponto flutuante.
- `comparison_symbol` aceita exclusivamente os símbolos relacionais `"<"`, `">"` e `"="`.

### 2.4. Normalização de respostas

A normalização é responsabilidade do avaliador, não do gerador. Ainda assim, o contrato precisa ser explícito para evitar ambiguidade.

#### Respostas de representação (`representation`)

- Aceitar inteiros (`"2"`), decimais com vírgula ou ponto (`"0,75"`, `"0.75"`), frações (`"3/4"`, `"3 / 4"`) e porcentagens (`"75%"`, `"75 %"`, `"12,5%"`).
- Remover espaços antes e depois e ao redor do separador (`/` ou `,` ou `.`) ou antes de `%`.
- Converter qualquer formato aceito para sua forma racional exata `{ numerador, denominador }`:
  - inteiro `n` → `n / 1`;
  - decimal com `k` casas → `unidades / 10^k`;
  - fração `a/b` (com `b > 0`) → `a / b`;
  - porcentagem `p%` (com `k` casas decimais) → `unidades_p / 10^(2 + k)`.
- Rejeitar valores negativos, divisões por zero, letras, símbolos desconhecidos, números mistos e porcentagens sem `%` quando a entrada vier com múltiplos símbolos.
- Comparar por produtos cruzados exatos (`n1 × d2 === n2 × d1`).

#### Respostas de símbolo de comparação (`comparison_symbol`)

- Remover espaços nas extremidades.
- Aceitar `"<"`, `">"` e `"="` (opcionalmente normalizar `"=="` para `"="` se o avaliador desejar; na especificação canônica o símbolo é `"="`).
- Rejeitar qualquer outro texto ou símbolo (`"<="`, `">="`, `"!="`, letras, números).

**Exemplos de normalização de `representation`:**

| Entrada | Resposta esperada | Valor racional | Resultado                            |
| ------- | ----------------- | -------------- | ------------------------------------ |
| `3/4`   | `3/4`             | `3/4`          | Aceita.                              |
| `0,75`  | `3/4`             | `3/4`          | Aceita (equivalente racional exato). |
| `75%`   | `3/4`             | `3/4`          | Aceita (equivalente racional exato). |
| `0.7`   | `3/4`             | `7/10`         | Rejeitada (`7/10 !== 3/4`).          |
| `-0,75` | `3/4`             | —              | Rejeitada (negativo).                |

### 2.5. Termos e formatos

| Termo                  | Definição                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Representação numérica | Forma de escrever um valor: inteiro (`2`), decimal (`0,75`), fração (`3/4`) ou porcentagem (`75%`).                       |
| Valor racional exato   | Fração `numerador/denominador` associada a uma representação para fins de cálculo e comparação sem ponto flutuante.       |
| Representações mistas  | Conjunto de valores apresentados em pelo menos dois formatos diferentes.                                                  |
| Referência mental      | Valor âncora como `1/2` (`0,5`, `50%`), `1/4` (`0,25`, `25%`) ou `1` (`100%`) usado para estimar ou comparar rapidamente. |
| Equivalência           | Condição em que duas representações distintas possuem exatamente o mesmo valor racional.                                  |

Nesta versão:

- todos os valores gerados são finitos e estritamente positivos (`> 0`);
- frações podem ser próprias (`a < b`) ou impróprias simples (`a > b`, com `a` não múltiplo de `b`), sempre na forma irredutível no enunciado;
- decimais têm no máximo 3 casas decimais e não terminam em zero após a vírgula;
- porcentagens têm no máximo 2 casas decimais e variam de `1%` a `200%` (permitindo comparar valores maiores que `1`, como `125%` vs `1,2`, a partir do nível intermediário);
- toda comparação é decidida por produtos cruzados de inteiros exatos.

### 2.6. Fronteiras entre geradores

Algumas habilidades se sobrepõem conceitualmente. Para evitar exercícios ambíguos, valem as seguintes fronteiras:

- **Comparação de grandezas (`GER-CMP-001`..`003`):** exige obrigatoriamente **representações diferentes** no mesmo exercício (pelo menos dois formatos distintos entre inteiro, fração, decimal e porcentagem).
- **Comparação de frações (`GER-FRA-003`):** compara exclusivamente frações entre si.
- **Comparação de decimais (`GER-DEC-002`):** compara exclusivamente decimais entre si.
- **Comparação de porcentagens (`GER-POR-004`):** compara porcentagens aplicadas a quantidades diferentes (`p% de Q`).
- **Conversão entre representações (`GER-DEC-005`, `GER-POR-001`):** pede a conversão direta de um formato para outro especificado, e não uma comparação ou seleção entre formatos mistos.
- **Comparação de valores / Preço por unidade (`Pensamento quantitativo`):** envolve contextos práticos com unidades monetárias ou físicas (R$, kg, g, L, mL).

---

## 3. Estrutura geral dos geradores

Todos os geradores devem seguir a mesma estrutura e produzir instâncias compatíveis com o contrato de saída da seção 8.

| Campo            | Descrição                                                             |
| ---------------- | --------------------------------------------------------------------- |
| ID               | Identificador único do gerador (`GER-CMP-00x`).                       |
| Habilidade       | Habilidade trabalhada pelo exercício (`rel.comparacao-de-grandezas`). |
| Objetivo         | Competência que o exercício pretende desenvolver.                     |
| Estratégias      | Formas de raciocínio estimuladas.                                     |
| Parâmetros       | Características utilizadas na geração, com tipo e faixa.              |
| Faixas por nível | Limites numéricos concretos para cada nível nominal.                  |
| Algoritmo        | Passos determinísticos de geração, com validação e rejeição.          |
| Validação        | Regras para garantir a validade do exercício.                         |
| Distratores      | Alternativas erradas plausíveis, derivadas de erros comuns.           |
| Explicação       | Estratégia de resolução apresentada ao jogador, em template.          |
| Exemplos         | Pelo menos um exemplo por nível.                                      |

Os geradores devem ser independentes do sistema de progressão. Sua responsabilidade é produzir exercícios válidos conforme os parâmetros recebidos e a semente fornecida.

---

## 4. Geradores

Nas tabelas de faixas, os valores indicam os limites permitidos para o nível nominal. O gerador deve sortear apenas combinações que satisfaçam **todas** as restrições ao mesmo tempo. Quando uma combinação violar alguma restrição, ela deve ser rejeitada e a geração deve retentar até `max_attempts` (padrão 100).

## 4.1. GER-CMP-001 — Comparação entre representações mistas

**Habilidade:** Comparação de grandezas (`rel.comparacao-de-grandezas`).

**Objetivo:** desenvolver a capacidade de comparar quatro valores expressos em representações distintas e identificar o maior ou o menor valor.

### Estratégias estimuladas

- Converter mentalmente os candidatos para uma representação comum (geralmente decimal ou porcentagem).
- Usar valores âncora (`0,5`, `50%`, `1`) para eliminar rapidamente candidatos extremos.
- Comparar frações com decimais convertendo a fração ou usando produtos cruzados.
- Reconhecer que uma representação com algarismos maiores (ex.: `75%` vs `0,8`) não garante um valor maior.

### Parâmetros de geração

| Parâmetro              | Tipo     | Descrição                                                                 |
| ---------------------- | -------- | ------------------------------------------------------------------------- |
| `alvo`                 | enum     | `maior` ou `menor`.                                                       |
| `formatos`             | lista    | Formatos presentes no conjunto (pelo menos 2 distintos).                  |
| `candidatos`           | lista    | Quatro representações exibidas ao jogador.                                |
| `valores_racionais`    | lista    | Pares `{ numerador, denominador }` correspondentes aos quatro candidatos. |
| `resposta`             | string   | Representação vencedora conforme `alvo`.                                  |
| `max_denominador`      | inteiro  | Limite superior dos denominadores das frações no nível.                   |
| `max_casas_decimais`   | inteiro  | Limite de casas decimais dos decimais no nível.                           |
| `permite_maior_que_um` | booleano | Indica se valores maiores que 1 são permitidos.                           |

### Faixas por nível

| Nível           | formatos disponíveis                          | frações (denominador)        | casas decimais | porcentagem               | valores > 1 | proximidade   |
| --------------- | --------------------------------------------- | ---------------------------- | -------------- | ------------------------- | ----------- | ------------- |
| `inicial`       | `inteiro`, `decimal`, `fracao`, `porcentagem` | `2, 4, 5, 10`                | `1`            | `10–90` (múltiplos de 10) | não         | livre         |
| `basico`        | `decimal`, `fracao`, `porcentagem`            | `2, 4, 5, 8, 10, 20`         | `1–2`          | `5–95` (múltiplos de 5)   | não         | livre         |
| `intermediario` | `inteiro`, `decimal`, `fracao`, `porcentagem` | `2–20` (finitas e simples)   | `1–2`          | `1–150` (inteiros)        | sim         | moderada      |
| `avancado`      | `decimal`, `fracao`, `porcentagem`            | `3–25` (inclui não decimais) | `2–3`          | `1–180` (até 1 casa)      | sim         | próxima       |
| `superior`      | `decimal`, `fracao`, `porcentagem`            | `3–50` (inclui não decimais) | `2–3`          | `1–200` (até 2 casas)     | sim         | muito próxima |

Observações:

- Sempre são apresentados exatamente quatro candidatos.
- Todos os quatro valores racionais devem ser estritamente distintos (não gerar dois candidatos equivalentes no mesmo conjunto).
- Deve haver pelo menos **dois** formatos diferentes no nível `inicial` e `basico`, e pelo menos **três** formatos diferentes a partir do nível `intermediario`.
- Em `avancado` e `superior`, os quatro valores devem estar próximos (por exemplo, diferença máxima entre o maior e o menor de `0,25` em `avancado` e `0,12` em `superior`), exigindo conversão cuidadosa.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `alvo` entre `maior` e `menor`.
3. Sortear os formatos dos quatro candidatos garantindo a diversidade mínima do nível.
4. Gerar quatro valores válidos em seus respectivos formatos, respeitando as faixas e a proximidade do nível.
5. Verificar por produtos cruzados que todos os quatro valores racionais são distintos.
6. Ordenar pelos valores racionais para determinar o único máximo e o único mínimo.
7. Embaralhar os candidatos para o enunciado e definir os outros três como distratores.
8. Montar a explicação convertendo os valores para uma base comum de comparação.
9. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- Deve haver exatamente quatro candidatos com formatos e valores racionais válidos.
- Pelo menos dois formatos distintos devem estar presentes (três a partir de `intermediario`).
- Todos os quatro valores racionais devem ser distintos entre si (`n1 × d2 !== n2 × d1`).
- A resposta deve ser exatamente uma das quatro representações apresentadas.
- `answer_type` deve ser `"representation"`.
- A explicação deve apresentar a comparação entre os quatro valores e destacar a resposta.

### Distratores

- As outras três representações apresentadas no conjunto.
- Nenhuma delas pode ser matematicamente equivalente à resposta.

### Explicação (template)

> Convertendo para uma mesma base (decimal ou percentual): `{rep_1} = {val_1}`, `{rep_2} = {val_2}`, `{rep_3} = {val_3}` e `{rep_4} = {val_4}`. O maior valor é `{maior}` e o menor é `{menor}`. Como o alvo é `{alvo}`, a resposta é `{resposta}`.

### Exemplos por nível

- **Inicial:** qual é o maior: `1/2`, `0,7`, `40%`, `1/4`? → `0,7`.
- **Básico:** qual é o menor: `3/4`, `0,65`, `80%`, `2/5`? → `2/5`.
- **Intermediário:** qual é o maior: `5/4`, `1,2`, `115%`, `6/5`? → (rejeita equivalência `1,2 = 6/5`, ex.: `5/4`, `1,18`, `122%`, `11/10`) → `5/4`.
- **Avançado:** qual é o menor: `3/7`, `0,42`, `43,5%`, `4/9`? → `0,42`.
- **Superior:** qual é o maior: `5/8`, `0,628`, `62,5%`, `7/11`? → `7/11`.

---

## 4.2. GER-CMP-002 — Relação de ordem entre duas representações

**Habilidade:** Comparação de grandezas (`rel.comparacao-de-grandezas`).

**Objetivo:** desenvolver a capacidade de decidir se uma grandeza é menor (`<`), maior (`>`) ou igual (`=`) a outra quando apresentadas em representações diferentes.

### Estratégias estimuladas

- Converter uma das representações para o formato da outra.
- Usar produtos cruzados quando houver fração e decimal/porcentagem (`3/7` vs `0,4` equivale a `3/7` vs `4/10`, logo `30 > 28`).
- Reconhecer equivalências exatas clássicas (`1/4 = 25% = 0,25`, `3/5 = 60% = 0,6`).
- Evitar armadilhas visuais (ex.: achar que `0,25 > 0,3` ou `1/8 > 1/5`).

### Parâmetros de geração

| Parâmetro          | Tipo   | Descrição                                        |
| ------------------ | ------ | ------------------------------------------------ |
| `esquerda`         | string | Representação à esquerda da comparação.          |
| `direita`          | string | Representação à direita da comparação.           |
| `formato_esquerda` | enum   | `inteiro`, `decimal`, `fracao` ou `porcentagem`. |
| `formato_direita`  | enum   | `inteiro`, `decimal`, `fracao` ou `porcentagem`. |
| `relacao`          | enum   | `"<"`, `">"` ou `"="`.                           |
| `diferenca_maxima` | número | Limite de proximidade quando `relacao !== "="`.  |

### Faixas por nível

| Nível           | pares de formatos                                                            | probabilidade de `=` | frações                                    | casas decimais | porcentagem               |
| --------------- | ---------------------------------------------------------------------------- | -------------------- | ------------------------------------------ | -------------- | ------------------------- |
| `inicial`       | (`fracao`, `decimal`), (`porcentagem`, `decimal`), (`fracao`, `porcentagem`) | `~25%`               | denominadores `2, 4, 5, 10`                | `1`            | `10–90` (múltiplos de 10) |
| `basico`        | todos os pares distintos                                                     | `~25%`               | denominadores `2, 4, 5, 8, 10, 20`         | `1–2`          | `5–100` (múltiplos de 5)  |
| `intermediario` | todos os pares distintos                                                     | `~30%`               | denominadores `2–20`                       | `1–2`          | `1–150` (inteiros)        |
| `avancado`      | todos os pares distintos                                                     | `~30%`               | denominadores `3–25` (inclui não decimais) | `2–3`          | `1–180` (até 1 casa)      |
| `superior`      | todos os pares distintos                                                     | `~30%`               | denominadores `3–50` (inclui não decimais) | `2–3`          | `1–200` (até 2 casas)     |

Observações:

- `formato_esquerda` e `formato_direita` devem ser sempre **distintos**.
- Quando `relacao === "="`, ambos os lados devem representar exatamente o mesmo número racional em formatos diferentes (ex.: `3/8` e `37,5%`, ou `0,6` e `3/5`).
- Quando `relacao !== "="`, os dois valores devem ser próximos no níveis `intermediario` a `superior`, para evitar comparações óbvias.

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `formato_esquerda` e `formato_direita` distintos entre os permitidos.
3. Decidir se o caso será de igualdade (`"="`) ou desigualdade (`"<"` ou `">"`).
4. Se igualdade: gerar um valor que admita representação exata válida nos dois formatos sorteados.
5. Se desigualdade: gerar dois valores válidos nos respectivos formatos que não sejam equivalentes e respeitem a proximidade do nível.
6. Comparar por produtos cruzados para determinar `relacao` (`"<"`, `">"` ou `"="`).
7. Definir os outros dois símbolos como distratores.
8. Montar o enunciado, a resposta e a explicação.
9. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- `formato_esquerda !== formato_direita`.
- Ambos os valores devem ser válidos e positivos dentro das faixas do nível.
- `relacao` deve corresponder exatamente ao resultado da comparação por produtos cruzados.
- `answer_type` deve ser `"comparison_symbol"`.
- `distractors` deve conter exatamente os outros dois símbolos de `["<", ">", "="]`.
- A explicação deve justificar a relação comparando as duas representações.

### Distratores

- Os dois símbolos relacionais que não correspondem à relação correta.

### Explicação (template)

Para `relacao === "="`:

> Convertendo as representações, vemos que `{esquerda}` e `{direita}` representam o mesmo valor (`{valor_comum}`). Portanto, `{esquerda} = {direita}`.

Para `relacao !== "="`:

> Comparando `{esquerda}` (`{equiv_esquerda}`) e `{direita}` (`{equiv_direita}`), observamos que `{esquerda} {relacao} {direita}`.

### Exemplos por nível

- **Inicial:** compare `1/2` e `0,5` → `=`.
- **Básico:** compare `3/4` e `70%` → `>`.
- **Intermediário:** compare `0,35` e `3/8` → `<`.
- **Avançado:** compare `3/7` e `0,4` → `>`.
- **Superior:** compare `62,5%` e `5/8` → `=`.

---

## 4.3. GER-CMP-003 — Equivalência entre representações distintas

**Habilidade:** Comparação de grandezas (`rel.comparacao-de-grandezas`).

**Objetivo:** desenvolver a capacidade de reconhecer o mesmo valor numérico escrito em uma representação diferente da original, descartando equivalências falsas e aproximações.

### Estratégias estimuladas

- Converter a referência mentalmente para fração irredutível, decimal ou porcentagem.
- Verificar equivalência exata sem arredondar (ex.: diferenciar `1/3` de `0,33` ou `33%`).
- Usar simplificação ou fator de escala para conferir frações equivalentes em formato diferente.

### Parâmetros de geração

| Parâmetro            | Tipo   | Descrição                                                                         |
| -------------------- | ------ | --------------------------------------------------------------------------------- |
| `referencia`         | string | Valor de referência exibido no enunciado.                                         |
| `formato_referencia` | enum   | `decimal`, `fracao` ou `porcentagem`.                                             |
| `formato_correta`    | enum   | Formato da alternativa equivalente (diferente de `formato_referencia`).           |
| `candidatos`         | lista  | Quatro representações candidatas (uma equivalente exata e três não equivalentes). |
| `resposta`           | string | Representação equivalente correta.                                                |
| `valor_racional`     | objeto | `{ numerador, denominador }` irredutível do valor de referência.                  |

### Faixas por nível

| Nível           | formato da referência              | frações (denominador) | casas decimais | porcentagem               | aproximações nos distratores                |
| --------------- | ---------------------------------- | --------------------- | -------------- | ------------------------- | ------------------------------------------- |
| `inicial`       | `decimal`, `fracao`, `porcentagem` | `2, 4, 5, 10`         | `1–2`          | `10–90` (múltiplos de 10) | não                                         |
| `basico`        | `decimal`, `fracao`, `porcentagem` | `2, 4, 5, 8, 10, 20`  | `1–2`          | `5–95` (múltiplos de 5)   | simples (`±5%`, `±0,05`)                    |
| `intermediario` | `decimal`, `fracao`, `porcentagem` | `2–25` (exatas)       | `1–2`          | `1–150` (inteiros)        | moderadas                                   |
| `avancado`      | `decimal`, `fracao`, `porcentagem` | `4–40` (exatas)       | `2–3`          | `1–180` (até 1 casa)      | próximas (`±0,01`, `±0,5%`)                 |
| `superior`      | `decimal`, `fracao`, `porcentagem` | `4–80` (exatas)       | `2–3`          | `1–200` (até 2 casas)     | muito próximas (`±0,005`, troca de dígitos) |

Observações:

- A alternativa correta deve estar em um formato **diferente** de `formato_referencia`.
- Sempre há exatamente quatro candidatos distintos, com apenas **um** matematicamente equivalente à referência.
- Nenhum distrator pode ser equivalente à referência, mesmo em outro formato (ex.: se a referência é `0,5`, nem `1/2` nem `50%` podem aparecer como distratores).

### Algoritmo de geração

1. Ler o nível nominal e derivar as faixas da tabela.
2. Sortear `formato_referencia` e `formato_correta` distintos.
3. Gerar um valor racional exato que possa ser representado validamente em ambos os formatos dentro das faixas do nível.
4. Formatar `referencia` e `resposta`.
5. Gerar três distratores em formatos variados próximos ao valor de referência (ex.: deslocamento de vírgula, inversão de termos, complemento para 1, variação de ±1 na última casa ou ±5%), verificando por produtos cruzados que nenhum é equivalente à referência nem entre si.
6. Embaralhar os quatro candidatos.
7. Montar a explicação mostrando a equivalência exata.
8. Validar; se falhar, retentar até `max_attempts`.

### Regras de validação

- `formato_correta !== formato_referencia`.
- Deve haver exatamente quatro candidatos distintos.
- Exatamente um candidato deve ter valor racional igual ao da referência (`n1 × d2 === n2 × d1`).
- `answer_type` deve ser `"representation"`.
- A explicação deve mostrar como `referencia` equivale a `resposta`.

### Distratores

- Os três candidatos não equivalentes gerados no algoritmo.

### Explicação (template)

> O valor `{referencia}` corresponde à fração irredutível `{numerador}/{denominador}`. Entre as opções, apenas `{resposta}` representa exatamente esse mesmo valor.

### Exemplos por nível

- **Inicial:** qual opção equivale a `0,5`? Opções: `1/2`, `2/5`, `5%`, `0,05` → `1/2`.
- **Básico:** qual opção equivale a `75%`? Opções: `3/4`, `3/5`, `0,075`, `4/5` → `3/4`.
- **Intermediário:** qual opção equivale a `3/20`? Opções: `15%`, `0,3`, `20%`, `1,5%` → `15%`.
- **Avançado:** qual opção equivale a `12,5%`? Opções: `1/8`, `1,25`, `1/12`, `0,12` → `1/8`.
- **Superior:** qual opção equivale a `3/16`? Opções: `18,75%`, `0,185`, `18,5%`, `3/15` → `18,75%`.

---

## 5. Dificuldade

A dificuldade efetiva de cada exercício é calculada pelas mesmas sete dimensões dos demais geradores:

| Dimensão        | Descrição                                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `magnitude`     | Quantidade de algarismos significativos e casas decimais dos valores envolvidos.                        |
| `estrutura`     | Quantidade de representações distintas presentes no mesmo exercício.                                    |
| `etapas`        | Quantidade de conversões ou comparações necessárias para decidir a resposta.                            |
| `reagrupamento` | Presença de denominadores não decimais, casas decimais múltiplas ou produtos cruzados com dois dígitos. |
| `familiaridade` | Quão comum é a equivalência ou comparação no nível.                                                     |
| `flexibilidade` | Necessidade de escolher entre converter para decimal, porcentagem ou usar produtos cruzados.            |
| `dependencias`  | Conhecimentos prévios exigidos (frações, decimais, porcentagens e multiplicação/divisão).               |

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

- **GER-CMP-001:** a dificuldade cresce com o número de formatos distintos (2 → 3 → 4), a proximidade entre os valores e a presença de frações não decimais.
- **GER-CMP-002:** a dificuldade cresce quando os valores são muito próximos ou exatamente equivalentes em formatos pouco óbvios (ex.: `3/8` e `37,5%`).
- **GER-CMP-003:** a dificuldade cresce com o tamanho do denominador, a presença de casas decimais em porcentagens e distratores obtidos por deslocamento de vírgula.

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
- Toda comparação entre representações deve ser feita por aritmética racional exata (`numerador × denominador`), sem ponto flutuante.

---

## 7. Regras gerais de geração e validação

Todos os geradores devem respeitar as seguintes regras:

1. **Validade matemática:** todo exercício precisa possuir uma resposta correta e verificável.
2. **Objetivo cognitivo:** cada exercício deve ter uma habilidade e uma finalidade de aprendizagem identificáveis (`rel.comparacao-de-grandezas`).
3. **Controle de dificuldade:** os parâmetros devem respeitar o nível solicitado e as faixas correspondentes.
4. **Variedade:** evitar repetição excessiva de estruturas numéricas. Manter uma janela configurável (padrão 20 exercícios) e rejeitar estrutura já usada nessa janela quando houver alternativa.
5. **Equivalência:** em `representation`, aceitar qualquer formato válido que corresponda exatamente ao mesmo valor racional da resposta.
6. **Consistência:** exercícios equivalentes em complexidade devem apresentar dificuldades semelhantes.
7. **Independência:** os geradores não devem controlar o progresso do jogador nem decidir qual exercício será apresentado.
8. **Reprodutibilidade:** seguir o contrato de semente da seção 6.
9. **Distratores:** todo exercício deve ter distratores plausíveis, nunca iguais ou matematicamente equivalentes à resposta correta.
10. **Limite de rejeição:** cada geração pode tentar no máximo `max_attempts` (padrão 100). Se esgotar, o motor deve receber um erro estruturado, e não um exercício inválido.
11. **Enunciado:** o `statement` deve ser claro, em português do Brasil, e não pode revelar a resposta nem a estratégia.
12. **Isolamento de responsabilidades:** o gerador produz a instância; normalização, pontuação, adaptação e exibição pertencem a outros componentes.

### Regras específicas de comparação de grandezas

- Todo exercício deve envolver pelo menos **dois formatos numéricos distintos** entre inteiro, decimal, fração e porcentagem.
- Todos os valores gerados devem ser finitos e estritamente positivos.
- Em `GER-CMP-001`, os quatro valores racionais devem ser distintos e ter máximo e mínimo únicos.
- Em `GER-CMP-002`, os dois formatos comparados devem ser distintos e a relação (`<`, `>`, `=`) deve ser exata por produtos cruzados.
- Em `GER-CMP-003`, exatamente um dos quatro candidatos pode ser equivalente à referência.
- A explicação deve apresentar a estratégia de conversão ou comparação usada e conter a resposta formatada.

---

## 8. Contrato de saída dos geradores

Cada gerador deverá produzir uma instância estruturada de exercício compatível com a tabela abaixo.

| Campo              | Tipo    | Obrigatório | Descrição                                                        |
| ------------------ | ------- | ----------- | ---------------------------------------------------------------- |
| `exercise_id`      | string  | sim         | Identificador único da instância.                                |
| `generator_id`     | string  | sim         | Identificador do gerador (`GER-CMP-00x`).                        |
| `skill_id`         | string  | sim         | Habilidade principal exercitada (`rel.comparacao-de-grandezas`). |
| `challenge_type`   | string  | sim         | Tipo de desafio; nesta versão, `conta_direta`.                   |
| `level`            | string  | sim         | Nível nominal solicitado (`inicial` a `superior`).               |
| `parameters`       | objeto  | sim         | Parâmetros efetivamente usados na geração.                       |
| `difficulty`       | objeto  | sim         | `level`, `dimensions` e `score` conforme a seção 5.              |
| `statement`        | string  | sim         | Enunciado apresentado ao jogador.                                |
| `answer_type`      | string  | sim         | `representation` ou `comparison_symbol` nesta versão.            |
| `expected_answer`  | string  | sim         | Representação vencedora ou símbolo (`<`, `>`, `=`).              |
| `accepted_answers` | lista   | não         | Outras respostas equivalentes aceitas; normalmente vazia.        |
| `distractors`      | lista   | sim         | Alternativas erradas plausíveis.                                 |
| `explanation`      | string  | sim         | Estratégia de resolução.                                         |
| `seed`             | inteiro | sim         | Semente usada na geração.                                        |
| `metadata`         | objeto  | não         | Dados auxiliares, como `sequence_index`.                         |

### Exemplo de instância

```json
{
	"exercise_id": "ex_cmp2b7c1",
	"generator_id": "GER-CMP-002",
	"skill_id": "rel.comparacao-de-grandezas",
	"challenge_type": "conta_direta",
	"level": "avancado",
	"parameters": {
		"esquerda": "3/7",
		"direita": "0,4",
		"formato_esquerda": "fracao",
		"formato_direita": "decimal",
		"relacao": ">",
		"diferenca_maxima": 0.1
	},
	"difficulty": {
		"level": "avancado",
		"dimensions": {
			"magnitude": 2,
			"estrutura": 4,
			"etapas": 3,
			"reagrupamento": 3,
			"familiaridade": 4,
			"flexibilidade": 4,
			"dependencias": 4
		},
		"score": 3
	},
	"statement": "Qual símbolo completa corretamente a comparação: 3/7 [?] 0,4?",
	"answer_type": "comparison_symbol",
	"expected_answer": ">",
	"accepted_answers": [],
	"distractors": ["<", "="],
	"explanation": "Comparando 3/7 (30/70) e 0,4 (28/70), observamos que 3/7 > 0,4.",
	"seed": 20260512,
	"metadata": {
		"sequence_index": 0
	}
}
```

O exemplo acima é ilustrativo. O motor pode acrescentar campos, desde que preserve os existentes e mantenha a compatibilidade das versões anteriores.

---

## 9. Evolução prevista

Os geradores desta especificação cobrem a base da habilidade **Comparação de grandezas**. Versões futuras podem acrescentar:

- **Ordenação completa:** ordenar 3 a 5 valores em representações mistas do menor para o maior.
- **Inclusão de razões e potências simples:** comparar `3:4` com `70%` ou `0,8`.
- **Números negativos:** comparação de grandezas positivas e negativas em representações mistas.
- **Dízimas periódicas simples:** comparação com `1/3`, `2/3` ou `1/6` reconhecendo a aproximação.
- **Grandezas com unidades:** integração com **Pensamento quantitativo** (`Comparação de valores` e `Preço por unidade`).

Essas extensões devem reutilizar o contrato de saída, o modelo de dificuldade e o contrato de semente definidos neste documento, acrescentando novos `generator_id` e novas regras específicas.
