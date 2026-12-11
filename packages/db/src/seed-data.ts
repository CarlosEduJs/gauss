import {
	EXPECTED_TIME_MS,
	GENERATOR_IDS,
	GENERATOR_NAMES,
	LEVEL_INDEX,
	LEVELS,
	SKILL_GRAPH,
	SKILL_IDS,
	type SkillId,
} from "@gauss/generators";

export interface TrackSeed {
	skillId: SkillId;
	slug: string;
	title: string;
	description: string;
	orderIndex: number;
	published: boolean;
}

export interface TrackStepSeed {
	trackSlug: string;
	stepIndex: number;
	kind: "explicacao" | "pratica" | "desafio";
	skillId: SkillId;
	targetLevel: "inicial" | "basico" | "intermediario" | "avancado" | "superior";
	config: Record<string, unknown>;
}

export interface AchievementSeed {
	code: string;
	name: string;
	description: string;
	criteria: Record<string, unknown>;
	points: number;
}

export interface GeneratorStatSeed {
	generatorId: string;
	level: "inicial" | "basico" | "intermediario" | "avancado" | "superior";
	attempts: number;
	correctCount: number;
	avgTimeMs: number;
	avgDifficulty: number;
	accuracy: number;
}

const SKILL_META: Record<
	SkillId,
	{ title: string; description: string; strategy: string }
> = {
	"ari.adicao": {
		title: "Adição Mental",
		description:
			"Somar números mentalmente explorando complementos e combinações.",
		strategy:
			"Agrupe parcelas que formam dezenas ou centenas exatas antes de somar o restante.",
	},
	"ari.subtracao": {
		title: "Subtração Mental",
		description:
			"Calcular diferenças usando contagem complementar e arredondamento.",
		strategy:
			"Transforme a subtração em distância entre dois números ou ajuste ambos igualmente.",
	},
	"ari.multiplicacao": {
		title: "Multiplicação Mental",
		description:
			"Desenvolver fluência com tabuada, dobro, metade e fatores simples.",
		strategy:
			"Use fatores conhecidos (×2, ×5, ×10) e decomponha o outro fator.",
	},
	"ari.divisao": {
		title: "Divisão Mental",
		description:
			"Compreender a relação entre dividendo, divisor, quociente e resto.",
		strategy:
			"Pense na multiplicação inversa e simplifique dividendo e divisor quando possível.",
	},
	"ari.decomposicao": {
		title: "Decomposição Numérica",
		description:
			"Dividir números em partes convenientes para facilitar operações.",
		strategy:
			"Separe centenas, dezenas e unidades ou escolha fatores fáceis de multiplicar.",
	},
	"ari.compensacao": {
		title: "Compensação",
		description:
			"Transformar operações em equivalentes mais simples ajustando os termos.",
		strategy:
			"Arredonde um número para a dezena ou centena mais próxima e compense a diferença no final.",
	},
	"ari.operacoes-combinadas": {
		title: "Operações Combinadas",
		description:
			"Resolver expressões com duas ou mais operações respeitando prioridades.",
		strategy:
			"Resolva primeiro parênteses, depois multiplicações/divisões e por fim adições/subtrações.",
	},
	"rel.fracoes": {
		title: "Frações",
		description:
			"Compreender fração de uma quantidade, equivalência, simplificação e comparação.",
		strategy:
			"Divida pelo denominador para achar 1 parte e multiplique pelo numerador; simplifique pelo MDC.",
	},
	"rel.decimais": {
		title: "Números Decimais",
		description:
			"Manipular valor posicional, comparação, operações e potências de 10.",
		strategy:
			"Alinhe pela vírgula completando casas quando necessário e use deslocamento para ×10/÷10.",
	},
	"rel.porcentagens": {
		title: "Porcentagens",
		description:
			"Calcular e interpretar proporções de base 100 e suas equivalências.",
		strategy:
			"Use referências como 10%, 25% e 50% ou converta para fração/decimal antes de multiplicar.",
	},
	"rel.razoes": {
		title: "Razões",
		description:
			"Comparar grandezas por relações multiplicativas e dividir em partes proporcionais.",
		strategy:
			"Simplifique a razão pelo MDC e encontre o valor de 1 parte na divisão proporcional.",
	},
	"rel.proporcoes": {
		title: "Proporções",
		description:
			"Identificar equivalência entre razões e calcular termos desconhecidos.",
		strategy:
			"Busque o fator de escala entre as razões ou simplifique antes de aplicar produtos cruzados.",
	},
	"rel.comparacao-de-grandezas": {
		title: "Comparação de Grandezas",
		description:
			"Comparar e reconhecer equivalências entre inteiros, frações, decimais e porcentagens.",
		strategy:
			"Converta os valores para uma base comum (decimal, porcentagem ou produtos cruzados).",
	},
	"rac.sequencias-numericas": {
		title: "Sequências Numéricas",
		description:
			"Identificar padrões aditivos, multiplicativos, de segunda ordem e alternados.",
		strategy:
			"Calcule as diferenças ou razões entre termos consecutivos para descobrir a lei de formação.",
	},
	"rac.regularidades": {
		title: "Regularidades",
		description:
			"Reconhecer regras recorrentes entre pares de entrada e saída.",
		strategy:
			"Teste uma hipótese de regra no primeiro par e valide nos exemplos seguintes.",
	},
	"rac.termos-desconhecidos": {
		title: "Termos Desconhecidos",
		description:
			"Descobrir valores ausentes em igualdades usando operações inversas.",
		strategy:
			"Desfaça as operações da igualdade na ordem inversa até isolar a incógnita.",
	},
	"rac.igualdades-e-desigualdades": {
		title: "Igualdades e Desigualdades",
		description:
			"Comparar expressões explorando invariância e estrutura sem cálculo longo.",
		strategy:
			"Procure compensações, fatores comuns ou dobro/metade entre os dois lados.",
	},
	"rac.relacoes-entre-operacoes": {
		title: "Relações entre Operações",
		description: "Deduzir novos resultados a partir de igualdades conhecidas.",
		strategy:
			"Use inversão e distributividade (ex.: a × (b + 1) = a × b + a) para reaproveitar o resultado.",
	},
	"est.probabilidade-basica": {
		title: "Probabilidade Básica",
		description:
			"Calcular a chance de eventos simples como fração irredutível.",
		strategy:
			"Divida a quantidade de casos favoráveis pelo total de casos possíveis e simplifique.",
	},
	"est.frequencia": {
		title: "Frequência",
		description:
			"Interpretar frequências absolutas e relativas em conjuntos de ocorrências.",
		strategy:
			"Subtraia as demais categorias do total ou calcule (contagem ÷ total) × 100.",
	},
	"est.media": {
		title: "Média Aritmética",
		description:
			"Calcular a média e determinar valores ausentes para atingir uma média alvo.",
		strategy:
			"Lembre que soma = quantidade × média; use esse total para achar termos faltantes.",
	},
	"est.comparacao-de-probabilidades": {
		title: "Comparação de Probabilidades",
		description:
			"Comparar chances entre experimentos com espaços amostrais distintos.",
		strategy:
			"Compare os valores relativos usando produtos cruzados em vez de olhar só os casos favoráveis.",
	},
	"est.estimativas": {
		title: "Estimativas",
		description:
			"Aproximar resultados de operações por arredondamento e ordem de grandeza.",
		strategy:
			"Arredonde cada operando para a dezena ou centena mais próxima antes de operar.",
	},
	"pen.comparacao-de-valores": {
		title: "Comparação de Valores",
		description:
			"Comparar custos totais e vantagens quantitativas em situações práticas.",
		strategy:
			"Calcule o total líquido de cada opção considerando quantidades e descontos.",
	},
	"pen.preco-por-unidade": {
		title: "Preço por Unidade",
		description:
			"Calcular o preço unitário e comparar pacotes de tamanhos diferentes.",
		strategy:
			"Converta para a mesma unidade (un., kg ou L) e divida o preço pela quantidade.",
	},
	"pen.variacao-percentual": {
		title: "Variação Percentual",
		description:
			"Calcular aumentos, descontos e taxas percentuais de variação.",
		strategy:
			"Calcule a porcentagem sobre o valor inicial e some (aumento) ou subtraia (desconto).",
	},
	"pen.escalas": {
		title: "Escalas",
		description: "Converter medidas entre mapas/desenhos e a realidade.",
		strategy:
			"Multiplique pela escala para ir ao real (cm → m/km) e divida para voltar ao mapa.",
	},
	"pen.estimativas-quantitativas": {
		title: "Estimativas Quantitativas",
		description:
			"Estimar totais de compras, múltiplos itens e descontos rapidamente.",
		strategy:
			"Arredonde preços como R$ 19,80 para R$ 20,00 e faça a conta mentalmente.",
	},
};

export function buildTrackSeeds(): {
	tracks: TrackSeed[];
	steps: TrackStepSeed[];
} {
	const tracks: TrackSeed[] = [];
	const steps: TrackStepSeed[] = [];

	SKILL_IDS.forEach((skillId, index) => {
		const meta = SKILL_META[skillId];
		const node = SKILL_GRAPH[skillId];
		const slug = skillId.replace(".", "-");

		tracks.push({
			skillId,
			slug,
			title: meta.title,
			description: meta.description,
			orderIndex: index,
			published: true,
		});

		steps.push(
			{
				trackSlug: slug,
				stepIndex: 0,
				kind: "explicacao",
				skillId,
				targetLevel: "inicial",
				config: {
					title: meta.title,
					strategy: meta.strategy,
					prerequisites: node.prerequisites,
				},
			},
			{
				trackSlug: slug,
				stepIndex: 1,
				kind: "pratica",
				skillId,
				targetLevel: "inicial",
				config: {
					questionCount: 5,
					generatorIds: node.generators,
					showHints: true,
				},
			},
			{
				trackSlug: slug,
				stepIndex: 2,
				kind: "pratica",
				skillId,
				targetLevel: "basico",
				config: {
					questionCount: 5,
					generatorIds: node.generators,
					showHints: true,
				},
			},
			{
				trackSlug: slug,
				stepIndex: 3,
				kind: "desafio",
				skillId,
				targetLevel: "intermediario",
				config: {
					questionCount: 5,
					generatorIds: node.generators,
					minAccuracy: 0.8,
				},
			},
		);
	});

	return { tracks, steps };
}

export const ACHIEVEMENT_SEEDS: readonly AchievementSeed[] = [
	{
		code: "placement_completed",
		name: "Primeiro Diagnóstico",
		description: "Completou o nivelamento inicial de 10 questões.",
		criteria: { type: "placement_completed" },
		points: 50,
	},
	{
		code: "first_track_completed",
		name: "Primeira Trilha",
		description: "Concluiu sua primeira trilha de aprendizagem.",
		criteria: { type: "tracks_completed", count: 1 },
		points: 100,
	},
	{
		code: "streak_3",
		name: "Aquecimento Constante",
		description: "Jogou 3 dias seguidos no Gauss.",
		criteria: { type: "streak_days", days: 3 },
		points: 75,
	},
	{
		code: "streak_7",
		name: "Semana Matemática",
		description: "Manteve uma sequência de 7 dias jogando.",
		criteria: { type: "streak_days", days: 7 },
		points: 200,
	},
	{
		code: "streak_30",
		name: "Hábito de Mestre",
		description: "Alcançou 30 dias seguidos de cálculo mental.",
		criteria: { type: "streak_days", days: 30 },
		points: 500,
	},
	{
		code: "area_ari_master",
		name: "Domínio em Aritmética Mental",
		description:
			"Alcançou domínio em todas as habilidades de Aritmética mental.",
		criteria: {
			type: "area_mastery",
			area: "aritmetica_mental",
			minMastery: 0.75,
		},
		points: 300,
	},
	{
		code: "area_rel_master",
		name: "Domínio em Relações Numéricas",
		description:
			"Alcançou domínio em frações, decimais, porcentagens, razões e proporções.",
		criteria: {
			type: "area_mastery",
			area: "relacoes_numericas",
			minMastery: 0.75,
		},
		points: 300,
	},
	{
		code: "area_rac_master",
		name: "Domínio em Raciocínio Matemático",
		description:
			"Alcançou domínio em sequências, regularidades e relações entre operações.",
		criteria: {
			type: "area_mastery",
			area: "raciocinio_matematico",
			minMastery: 0.75,
		},
		points: 300,
	},
	{
		code: "area_est_master",
		name: "Domínio em Probabilidade e Estatística",
		description:
			"Alcançou domínio em probabilidade, frequência, média e estimativas.",
		criteria: {
			type: "area_mastery",
			area: "probabilidade_e_estatistica",
			minMastery: 0.75,
		},
		points: 300,
	},
	{
		code: "area_pen_master",
		name: "Domínio em Pensamento Quantitativo",
		description:
			"Alcançou domínio em comparação de valores, escalas e variação percentual.",
		criteria: {
			type: "area_mastery",
			area: "pensamento_quantitativo",
			minMastery: 0.75,
		},
		points: 300,
	},
	{
		code: "daily_first",
		name: "Desafio do Dia",
		description: "Completou seu primeiro Desafio do Dia.",
		criteria: { type: "daily_completed", count: 1 },
		points: 100,
	},
	{
		code: "duel_first_win",
		name: "Vitória no Duelo",
		description: "Venceu seu primeiro duelo ao vivo.",
		criteria: { type: "duel_wins", count: 1 },
		points: 150,
	},
	{
		code: "sharp_estimator",
		name: "Olho Clínico",
		description: "Acertou uma estimativa com precisão de 90% ou mais.",
		criteria: { type: "estimation_accuracy", minAccuracy: 0.9 },
		points: 120,
	},
	{
		code: "puzzle_solver",
		name: "Mestre dos Quebra-Cabeças",
		description: "Resolveu 10 desafios de quebra-cabeça numérico.",
		criteria: {
			type: "challenge_type_correct",
			challengeType: "quebra_cabeca",
			count: 10,
		},
		points: 200,
	},
	{
		code: "league_prata",
		name: "Liga Prata",
		description: "Subiu para a Liga Prata.",
		criteria: { type: "league", league: "prata" },
		points: 150,
	},
	{
		code: "league_ouro",
		name: "Liga Ouro",
		description: "Alcançou a Liga Ouro.",
		criteria: { type: "league", league: "ouro" },
		points: 400,
	},
];

export function buildGeneratorStatSeeds(): GeneratorStatSeed[] {
	const rows: GeneratorStatSeed[] = [];
	for (const generatorId of GENERATOR_IDS) {
		void GENERATOR_NAMES[generatorId];
		for (const level of LEVELS) {
			rows.push({
				generatorId,
				level,
				attempts: 0,
				correctCount: 0,
				avgTimeMs: EXPECTED_TIME_MS[level],
				avgDifficulty: LEVEL_INDEX[level],
				accuracy: 0.8,
			});
		}
	}
	return rows;
}
