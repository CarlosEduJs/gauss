# Gauss — Conceito do Jogo

## Visão geral

Gauss é um jogo competitivo de cálculo mental cujo objetivo principal é desenvolver a capacidade de raciocinar com números. A competição existe para motivar; o que o jogo entrega de fato é progresso no senso numérico.

O nome homenageia Carl Friedrich Gauss, matemático que, segundo a história conhecida, somou de cabeça os números de 1 a 100 ainda criança ao perceber um padrão. Essa é a ideia do jogo: enxergar caminhos inteligentes, e não só calcular mais rápido.

Os exercícios não são fixos. Eles são gerados dinamicamente, de acordo com o nível e as dificuldades de cada jogador.

## Princípios de design

Toda decisão do jogo passa por uma pergunta: isso faz a pessoa pensar melhor com números, ou só mais rápido?

- **Raciocínio antes de velocidade.** A velocidade é bem-vinda como consequência do raciocínio, nunca como substituta dele.
- **O jogo se adapta à pessoa.** Cada jogador enfrenta um desafio do seu tamanho, seja criança ou adulto.
- **Ensinar caminhos, não só cobrar respostas.** Erros e respostas lentas viram oportunidade de mostrar uma estratégia.
- **Competição como tempero.** O ranking motiva, mas o progresso pessoal é o centro da experiência.
- **Pressão na medida certa.** Tempo apertado demais gera chute e ansiedade; por isso existem modos com e sem cronômetro.

## Público e contextos de uso

O Gauss é para qualquer pessoa que queira raciocinar melhor com números, de crianças aprendendo a tabuada a adultos buscando um desafio. O nivelamento inicial e a dificuldade adaptativa permitem que públicos tão diferentes usem o mesmo jogo.

O núcleo é um só; muda apenas quem joga junto:

| Contexto | Para quem                          | Como funciona                                            |
| -------- | ---------------------------------- | -------------------------------------------------------- |
| Solo     | Quem quer treinar no próprio ritmo | Trilhas de aprendizado e treino adaptativo               |
| Social   | Amigos e família                   | Desafio do dia e duelos                                  |
| Grupo    | Escolas, professores, equipes      | Uma sala criada por alguém, com ranking só daquele grupo |

## Modos de jogo

O Gauss tem cinco modos, que vão do aprendizado calmo à disputa cronometrada:

| Modo           | Cronômetro | Ranking            | Propósito                                                                                    |
| -------------- | ---------- | ------------------ | -------------------------------------------------------------------------------------------- |
| Trilhas        | Não        | Não                | Aprender uma técnica por vez: explicação curta, prática e desafio para desbloquear a próxima |
| Treino         | Não        | Não                | Praticar com dicas, focando nos pontos fracos                                                |
| Desafio do dia | Sim        | Geral              | Todos recebem a mesma sequência no dia, o que torna a comparação justa e cria hábito         |
| Duelo          | Sim        | Entre os jogadores | Dois ou mais jogadores recebem as mesmas contas ao vivo; quem acerta primeiro pontua         |
| Sala de grupo  | Opcional   | Do grupo           | Um professor, família ou equipe cria a sala e acompanha o próprio ranking                    |

## Tipos de desafio

Variar o formato das perguntas obriga o jogador a pensar de jeitos diferentes, em vez de decorar respostas.

- **Conta direta:** resolver uma operação, simples ou encadeada (7 × 8 − 15).
- **Estimativa:** chegar perto do resultado; quanto mais perto, mais pontos.
- **Conta reversa:** descobrir o termo que falta (que número vezes 7 dá 84?).
- **Verdadeiro ou falso:** julgar se um resultado faz sentido.
- **Quebra-cabeça:** combinar números para chegar a um alvo (usar 3, 5, 8 e 2 para chegar a 24).
- **Mercadinho:** situações do dia a dia com troco, desconto e porcentagem.
- **Sequência:** completar um padrão numérico.

## Progressão e pontuação

A progressão mede quanto o jogador melhora; a pontuação mantém a motivação no dia a dia.

**Progressão**

1. **Nivelamento:** cerca de 10 contas variadas no primeiro acesso definem o ponto de partida.
2. **Dificuldade adaptativa:** o nível sobe ou desce sozinho conforme acertos e tempo de resposta.
3. **Reforço dos pontos fracos:** contas erradas ou lentas voltam com mais frequência, como cartões de memorização.
4. **Relatório pessoal:** mostra o que já está dominado e o que ainda pega (ex.: "o 7 × 8 ainda te pega").

**Pontuação e motivação**

- Pontos por acerto, com bônus por velocidade.
- Combo: acertos seguidos multiplicam os pontos; um erro zera o combo.
- Penalidade por erro, para desestimular chutes.
- Ligas (bronze, prata, ouro) para que iniciantes não disputem com veteranos.
- Recordes pessoais e sequência de dias jogados, comparando o jogador consigo mesmo.

## Áreas de aplicação

O Gauss cobre cinco áreas. Elas organizam as trilhas, o relatório pessoal e a geração dos exercícios.

| Área                        | O que abrange                                                        | Exemplos de desafio                                                       |
| --------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Aritmética mental           | Adição, subtração, multiplicação, divisão e operações combinadas     | 48 + 37; 23 × 4; 7 × 8 − 15                                               |
| Probabilidade e estatística | Chances, médias, proporções, interpretação de dados e estimativas    | Qual a chance de tirar um número par num dado? Qual a média de 6, 9 e 12? |
| Raciocínio matemático       | Sequências, padrões, relações, lógica e reconhecimento de estruturas | Qual o próximo número: 2, 6, 12, 20...? Use 3, 5, 8 e 2 para chegar a 24  |
| Relações numéricas          | Frações, porcentagens, razões, proporções e escalas                  | Quanto é 15% de 80? Num mapa 1:50.000, 4 cm equivalem a quantos km?       |
| Pensamento quantitativo     | Comparação de grandezas e tomada de decisões com números             | O que é maior, 3/7 ou 0,4? Pacote de 2 kg por R$ 18 ou de 500 g por R$ 5? |

Os tipos de desafio atravessam as áreas: uma estimativa pode ser de aritmética, de porcentagem ou de média. Assim, cada exercício é definido pelo par área + tipo de desafio.

O cálculo mental é apoiado por estratégias que o jogo ensina: complementos de 10 e 100, arredondar e compensar, decompor números e atalhos como multiplicar por 5, 9 e 11.

## Algoritmo de geração de exercícios

O Gauss não guarda perguntas prontas: guarda receitas que geram perguntas novas a cada rodada, ajustadas ao jogador.

**Componentes**

- **Mapa de habilidades:** cada área se divide em habilidades pequenas (ex.: "somar 2 dígitos com reagrupamento", "multiplicar por 5"), ligadas por pré-requisitos. Uma habilidade só é liberada quando as anteriores estão dominadas.
- **Geradores parametrizados:** cada habilidade tem um gerador que recebe parâmetros de dificuldade e devolve a pergunta, a resposta, a estratégia para explicar depois e alternativas erradas plausíveis, baseadas em erros comuns. Regras evitam contas triviais, injustas ou repetidas.
- **Dificuldade por características:** a dificuldade vem de traços concretos, como número de dígitos, reagrupamento, operações encadeadas, frações ou decimais.
- **Modelo do jogador:** cada habilidade tem uma estimativa de domínio atualizada a cada resposta, com base em acerto e tempo. A proposta é um sistema tipo Elo, em que jogador e exercício têm nota, o que também alimenta ligas e duelos.
- **Seletor:** escolhe o próximo exercício numa mistura de cerca de 70% no nível atual (mirando \~80% de acerto), 20% de revisão com repetição espaçada e 10% um pouco acima do nível.
- **Avaliação:** acerto e tempo são comparados com o esperado para a dificuldade. Em estimativas, a pontuação depende de quão perto a resposta chegou.
- **Semente:** no desafio do dia e nos duelos, uma mesma semente gera a mesma sequência para todos, garantindo justiça.
- **Recalibração:** a dificuldade estimada de cada tipo de exercício é ajustada com dados reais de acerto e tempo de todos os jogadores.

**Ciclo de cada rodada**

1. O seletor consulta o modelo do jogador e escolhe habilidade, tipo de desafio e dificuldade.
2. O gerador cria o exercício.
3. O jogador responde.
4. A avaliação calcula a pontuação e, se preciso, mostra a estratégia.
5. O modelo do jogador é atualizado, e o ciclo recomeça.

## Respostas e área de cálculo

Em todos os modos o jogador escolhe como responder. A área de cálculo é um apoio opcional, fora da avaliação: quem preferir papel ou fazer tudo de cabeça não perde nada.

**Área de cálculo (rascunho)**

- Um espaço livre para o jogador escrever ou desenhar o próprio cálculo, se quiser.
- Não há reconhecimento nem conversão do que é escrito: a área serve só ao jogador.
- Funciona melhor em celular e tablet; no computador, desenhar com mouse é menos confortável.
