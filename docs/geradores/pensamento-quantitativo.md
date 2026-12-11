# Gauss — Especificação dos Geradores de Pensamento Quantitativo

**Versão:** 0.1

## 1. Objetivo

Definir o funcionamento dos geradores responsáveis pela produção de exercícios da área de **Pensamento quantitativo**, cobrindo suas cinco habilidades canônicas: **Comparação de valores**, **Preço por unidade**, **Variação percentual**, **Escalas** e **Estimativas quantitativas**.

O propósito dessa área é aplicar o raciocínio numérico na interpretação de grandezas, tomadas de decisão e situações práticas do cotidiano, estimulando:

- comparação de valores totais e diferenças econômicas entre opções de compra ou orçamento;
- cálculo e comparação do preço por unidade (considerando quantidades e conversões simples como g/kg e mL/L);
- cálculo de aumentos, descontos e taxas de variação percentual;
- conversão entre medida no desenho/mapa e medida real usando escalas (`1:E`);
- aproximação rápida de custos, descontos e totais em cenários práticos.

Os exercícios devem priorizar o senso numérico e a escolha de estratégias práticas, evitando contas mecânicas com decimais extensos.

> **Escopo desta versão:** os geradores aqui especificados produzem exercícios com `challenge_type = "conta_direta"`, utilizando valores finitos exatos (inteiros ou decimais com até 2 casas) e estimativas com alternativa arredondada única e inequívoca. Juros compostos, impostos em cascata e regras de três compostas pertencem a especificações próprias.

---

## 2. Convenções e identificadores

### 2.1. Habilidades e geradores

| Gerador     | Habilidade                | skill_id                        |
| ----------- | ------------------------- | ------------------------------- |
| GER-PEN-001 | Comparação de valores     | `pen.comparacao-de-valores`     |
| GER-PEN-002 | Preço por unidade         | `pen.preco-por-unidade`         |
| GER-PEN-003 | Variação percentual       | `pen.variacao-percentual`       |
| GER-PEN-004 | Escalas                   | `pen.escalas`                   |
| GER-PEN-005 | Estimativas quantitativas | `pen.estimativas-quantitativas` |

O `skill_id` segue o padrão `pen.<habilidade>`, onde `<habilidade>` é o nome da habilidade em minúsculas, sem acentos e com hífens no lugar de espaços.

### 2.2. Níveis de dificuldade

| Nome            | Índice | Papel                                                                                                                       |
| --------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| `inicial`       | 1      | Valores inteiros simples, preços por unidade inteiros, descontos/aumentos de 10% a 50% e escalas em metros.                 |
| `basico`        | 2      | Comparação de pacotes múltiplos de 5/10, variações múltiplas de 5%, escalas com conversão simples para km.                  |
| `intermediario` | 3      | Preços com duas casas decimais (centavos), taxa de variação percentual e conversão entre g/kg ou mL/L.                      |
| `avancado`      | 4      | Comparações muito próximas, descontos/aumentos com porcentagens quebradas e escalas variadas (`1:25.000`, `1:50.000`).      |
| `superior`      | 5      | Alta precisão em centavos, variações percentuais decimais, escalas compostas e estimativas de múltiplos itens com desconto. |

### 2.3. Tipos de desafio e de resposta

**Tipo de desafio (nesta versão):** `conta_direta`.

**Tipos de resposta:**

| answer_type         | Uso nesta especificação                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `comparison_symbol` | Comparação de valores totais (`GER-PEN-001`) e comparação de custo-benefício (`GER-PEN-002`).                             |
| `decimal`           | Preço por unidade (`GER-PEN-002`), valor final após aumento/desconto (`GER-PEN-003`) e medidas em escala (`GER-PEN-004`). |
| `percentage`        | Taxa de variação percentual em `GER-PEN-003`.                                                                             |
| `integer`           | Melhor estimativa prática arredondada em `GER-PEN-005`.                                                                   |

---

## 3. Geradores

## 3.1. GER-PEN-001 — Comparação de valores

**Habilidade:** Comparação de valores (`pen.comparacao-de-valores`).

**Objetivo:** comparar duas opções de compra ou orçamento envolvendo multiplicação de itens ou descontos fixos, decidindo qual opção resulta em valor menor, maior ou igual (`<`, `>`, `=`).

### Parâmetros e faixas por nível

- `tipo`: `compra_multipla` (`q1 × p1` vs `q2 × p2`) ou `valor_com_ajuste` (`v1 − d1` vs `v2 − d2`).
- `valor_esquerda`, `valor_direita` (inteiros escalonados em centavos, exatos).
- `relacao`: `"<"`, `">"` ou `"="`.
- Níveis `inicial` e `basico`: preços inteiros (`R$ 2` a `R$ 80`); `intermediario` a `superior`: centavos exatos (`.50`, `.25`, `.75`, `.10`..`.90`) com diferenças pequenas entre as opções (`<= R$ 5,00`).

### Distratores e explicação

- `answer_type`: `"comparison_symbol"`, distratores = os outros dois símbolos de `["<", ">", "="]`.
- Explicação detalha o valor total de cada opção e justifica o símbolo.

---

## 3.2. GER-PEN-002 — Preço por unidade

**Habilidade:** Preço por unidade (`pen.preco-por-unidade`).

**Objetivo:** calcular o preço unitário de um pacote ou comparar dois pacotes de tamanhos diferentes (inclusive com unidades diferentes como `g` e `kg`, `mL` e `L`).

### Parâmetros e faixas por nível

- `tipo`: `preco_unitario` (`decimal`) ou `comparacao_pacotes` (`comparison_symbol`).
- `inicial`: `preco_unitario` com unidades inteiras (`2` a `10` unidades) e resultado inteiro (`R$ 2` a `R$ 30`).
- `basico`: `preco_unitario` e `comparacao_pacotes` na mesma unidade.
- `intermediario` a `superior`: inclui pacotes com `500 g` vs `1 kg` / `2 kg`, `250 mL` vs `1 L` e preços unitários com até 2 casas decimais exatas.

---

## 3.3. GER-PEN-003 — Variação percentual

**Habilidade:** Variação percentual (`pen.variacao-percentual`).

**Objetivo:** calcular o valor final após um aumento ou desconto percentual, ou determinar a taxa percentual de variação entre valor inicial e final.

### Parâmetros e faixas por nível

- `tipo`: `aumento` (`decimal`), `desconto` (`decimal`) ou `taxa_variacao` (`percentage`).
- `valor_inicial`, `percentual`, `valor_final`.
- `inicial`: `aumento` e `desconto` com `10%–50%` (múltiplos de 10) e valores múltiplos de `10`.
- `basico`: `5%–50%` (múltiplos de 5), resultados inteiros ou `.5`.
- `intermediario`: inclui `taxa_variacao` (porcentagem inteira exata entre `5%` e `80%`).
- `avancado` e `superior`: porcentagens com até 1 casa decimal (`12,5%`, `15%`, `7,5%`) e resultados exatos com até 2 casas decimais.

---

## 3.4. GER-PEN-004 — Escalas

**Habilidade:** Escalas (`pen.escalas`).

**Objetivo:** converter medidas entre o mapa/desenho (`cm`) e a realidade (`m` ou `km`) usando escalas do tipo `1:E`.

### Parâmetros e faixas por nível

- `tipo`: `medida_real` ou `medida_desenho`.
- `escala`: denominador `E` (`100`, `200`, `500`, `1.000`, `10.000`, `25.000`, `50.000`, `100.000`, `200.000`).
- `medida_cm`, `medida_real`, `unidade_real` (`"m"` ou `"km"`).
- `inicial`: `medida_real` em metros com escalas `1:100`, `1:200`, `1:500`.
- `basico`: `medida_real` e `medida_desenho` em metros ou km inteiros (`1:1.000`, `1:10.000`, `1:50.000`).
- `intermediario` a `superior`: escalas `1:25.000`, `1:50.000`, `1:200.000` com resultados exatos inteiros ou decimais (`.5`, `.25`, `.2`).

---

## 3.5. GER-PEN-005 — Estimativas quantitativas

**Habilidade:** Estimativas quantitativas (`pen.estimativas-quantitativas`).

**Objetivo:** estimar rapidamente totais de compras, multiplicações de itens ou descontos aproximados em situações cotidianas, escolhendo a única opção redonda mais próxima.

### Parâmetros e faixas por nível

- `tipo`: `soma_precos`, `multiplos_itens` ou `desconto_aproximado`.
- `answer_type`: `"integer"`, com 4 opções redondas distintas onde a distância da melhor estimativa é estritamente menor que metade da distância para qualquer distrator.
- `inicial`: soma de 2 preços próximos de dezenas (`R$ 19 + R$ 28`).
- `basico`: soma de 3 preços ou `Q` itens com preço próximo de dezena.
- `intermediario` a `superior`: preços com centavos (`R$ 19,90`, `R$ 49,80`) e descontos aproximados (`~20% de R$ 198`).

---

## 4. Dificuldade, Semente, Validação e Contrato de saída

Seguem exatamente as mesmas 7 dimensões de dificuldade (`0,20`, `0,20`, `0,15`, `0,15`, `0,10`, `0,10`, `0,10`), o mesmo contrato determinístico de semente (`hash32(seed_base, generator_id, sequence_index)` + PRNG determinístico) e o mesmo contrato de saída JSON (`ExerciseInstance`) dos demais geradores.
