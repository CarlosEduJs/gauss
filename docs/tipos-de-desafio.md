# Gauss — Tipos de Desafio

**Versão:** 0.1

## 1. Objetivo

Documentar os **7 tipos de desafio** (`ChallengeType`) previstos no README.md e implementados em `packages/generators`, definindo seus formatos de resposta, regras de avaliação e geradores dedicados.

---

## 2. Tipos de desafio suportados

| `challenge_type`      | `answer_type`                                                                                              | Geradores                                                                                                    | Descrição                                                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `conta_direta`        | `integer`, `decimal`, `fraction`, `percentage`, `ratio`, `representation`, `comparison_symbol`, `term_set` | `GER-ARI`, `GER-FRA`, `GER-DEC`, `GER-POR`, `GER-RAZ`, `GER-PRO`, `GER-CMP`, `GER-RAC`, `GER-EST`, `GER-PEN` | Resolução explícita de operação, conversão, comparação ou problema direto.                                                            |
| `verdadeiro_ou_falso` | `boolean`                                                                                                  | `GER-DES-001`                                                                                                | Julgamento de plausibilidade ou exatidão de uma igualdade (`true`/`false`, `"verdadeiro"`/`"falso"`, `"v"`/`"f"`).                    |
| `estimativa`          | `integer`                                                                                                  | `GER-DES-002`                                                                                                | Estimativa contínua com **pontuação por proximidade** (`evaluateEstimationAccuracy`).                                                 |
| `conta_reversa`       | `integer`                                                                                                  | `GER-DES-003`                                                                                                | Descoberta de um operando desconhecido a partir do resultado final.                                                                   |
| `quebra_cabeca`       | `expression`                                                                                               | `GER-DES-004`                                                                                                | Combinação exata de um conjunto de números (`parameters.numeros`) com `+`, `−`, `×`, `÷` e parênteses para atingir `parameters.alvo`. |
| `mercadinho`          | `decimal`                                                                                                  | `GER-DES-005`                                                                                                | Situações do cotidiano com compras múltiplas, troco e desconto percentual.                                                            |
| `sequencia`           | `integer`                                                                                                  | `GER-DES-006`                                                                                                | Identificação de padrões numéricos em sequência (`aditiva`, `subtrativa`, `multiplicativa`, `segunda_ordem`, `alternada`).            |

---

## 3. Regras específicas de avaliação

### 3.1. `verdadeiro_ou_falso` (`boolean`)

- Normaliza `true`, `false`, `"verdadeiro"`, `"falso"`, `"v"`, `"f"`, `"true"`, `"false"` (case-insensitive).
- Rejeita textos desconhecidos, números ou listas.

### 3.2. `estimativa` (pontuação por proximidade)

- `evaluateEstimationAccuracy(exercise, raw)` calcula:

```
accuracy = clamp(1 - |palpite - valor_exato| / tolerancia, 0, 1)
correct  = accuracy >= 0.5
```

- No modelo do jogador (`evaluateAndUpdatePlayer`), o `performance` é multiplicado por `accuracy` quando `correct = true`, ajustando o ganho de Elo e a pontuação proporcionalmente à precisão.

### 3.3. `quebra_cabeca` (`expression`)

- Utiliza um parser aritmético determinístico (sem `eval`), aceitando `+`, `-`/`−`, `*`/`×`, `/`/`÷` e parênteses.
- Verifica simultaneamente:
  1. que o multiconjunto de números usados na expressão é exatamente igual a `parameters.numeros`;
  2. que o valor avaliado é exatamente igual a `parameters.alvo` (rejeitando divisões por zero ou sintaxe inválida).
