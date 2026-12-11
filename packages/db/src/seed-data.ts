import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
import { sanitizeSvg } from "./svg-sanitizer";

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
	category: string;
	tier: "bronze" | "silver" | "gold" | null;
	iconCode: string | null;
	rarity: "common" | "uncommon" | "rare" | "epic" | "legendary";
	hidden: boolean;
	criteria: Record<string, unknown>;
	points: number;
}

export type CosmeticKind =
	| "avatar"
	| "badge"
	| "medal"
	| "frame"
	| "title"
	| "reward_icon"
	| "profile_background"
	| "rank";

export type CosmeticRarity =
	| "common"
	| "uncommon"
	| "rare"
	| "epic"
	| "legendary";

export interface CosmeticItemSpec {
	code: string;
	kind: CosmeticKind;
	name: string;
	description: string;
	svgRelativePath: string | null;
	rarity: CosmeticRarity;
	priceSparks: number;
	unlockCriteria: Record<string, unknown>;
	metadata: Record<string, unknown>;
}

export interface CosmeticItemSeed {
	code: string;
	kind: CosmeticKind;
	name: string;
	description: string;
	svg: string;
	rarity: CosmeticRarity;
	priceSparks: number;
	unlockCriteria: Record<string, unknown>;
	metadata: Record<string, unknown>;
	enabled: boolean;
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
		category: "primeiros_passos",
		tier: "bronze",
		iconCode: "badge_first_step",
		rarity: "common",
		hidden: false,
		criteria: { type: "placement_completed" },
		points: 50,
	},
	{
		code: "first_track_completed",
		name: "Primeira Trilha",
		description: "Concluiu sua primeira trilha de aprendizagem.",
		category: "primeiros_passos",
		tier: "bronze",
		iconCode: "badge_first_step",
		rarity: "common",
		hidden: false,
		criteria: { type: "tracks_completed", count: 1 },
		points: 100,
	},
	{
		code: "streak_3",
		name: "Aquecimento Constante",
		description: "Jogou 3 dias seguidos no Gauss.",
		category: "consistencia",
		tier: "bronze",
		iconCode: "badge_daily_thinker",
		rarity: "common",
		hidden: false,
		criteria: { type: "streak_days", days: 3 },
		points: 75,
	},
	{
		code: "streak_7",
		name: "Semana Matemática",
		description: "Manteve uma sequência de 7 dias jogando.",
		category: "consistencia",
		tier: "silver",
		iconCode: "badge_daily_thinker",
		rarity: "uncommon",
		hidden: false,
		criteria: { type: "streak_days", days: 7 },
		points: 200,
	},
	{
		code: "streak_30",
		name: "Hábito de Mestre",
		description: "Alcançou 30 dias seguidos de cálculo mental.",
		category: "consistencia",
		tier: "gold",
		iconCode: "badge_daily_thinker",
		rarity: "epic",
		hidden: false,
		criteria: { type: "streak_days", days: 30 },
		points: 500,
	},
	{
		code: "area_ari_master",
		name: "Domínio em Aritmética Mental",
		description:
			"Alcançou domínio em todas as habilidades de Aritmética mental.",
		category: "dominio",
		tier: "gold",
		iconCode: "badge_arithmetic_master",
		rarity: "rare",
		hidden: false,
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
		category: "dominio",
		tier: "gold",
		iconCode: "badge_arithmetic_master",
		rarity: "rare",
		hidden: false,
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
		category: "dominio",
		tier: "gold",
		iconCode: "badge_pattern_seeker",
		rarity: "rare",
		hidden: false,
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
		category: "dominio",
		tier: "gold",
		iconCode: "badge_estimation_precision",
		rarity: "rare",
		hidden: false,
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
		category: "dominio",
		tier: "gold",
		iconCode: "badge_gauss_legacy",
		rarity: "rare",
		hidden: false,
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
		category: "consistencia",
		tier: "bronze",
		iconCode: "badge_daily_thinker",
		rarity: "common",
		hidden: false,
		criteria: { type: "daily_completed", count: 1 },
		points: 100,
	},
	{
		code: "duel_first_win",
		name: "Vitória no Duelo",
		description: "Venceu seu primeiro duelo ao vivo.",
		category: "competicao",
		tier: "bronze",
		iconCode: "badge_first_step",
		rarity: "uncommon",
		hidden: false,
		criteria: { type: "duel_wins", count: 1 },
		points: 150,
	},
	{
		code: "sharp_estimator",
		name: "Olho Clínico",
		description: "Acertou uma estimativa com precisão de 90% ou mais.",
		category: "estrategia",
		tier: "silver",
		iconCode: "badge_estimation_precision",
		rarity: "uncommon",
		hidden: false,
		criteria: { type: "estimation_accuracy", minAccuracy: 0.9 },
		points: 120,
	},
	{
		code: "puzzle_solver",
		name: "Mestre dos Quebra-Cabeças",
		description: "Resolveu 10 desafios de quebra-cabeça numérico.",
		category: "exploracao",
		tier: "silver",
		iconCode: "badge_pattern_seeker",
		rarity: "uncommon",
		hidden: false,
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
		category: "competicao",
		tier: "silver",
		iconCode: "badge_gauss_legacy",
		rarity: "uncommon",
		hidden: false,
		criteria: { type: "league", league: "prata" },
		points: 150,
	},
	{
		code: "league_ouro",
		name: "Liga Ouro",
		description: "Alcançou a Liga Ouro.",
		category: "competicao",
		tier: "gold",
		iconCode: "badge_gauss_legacy",
		rarity: "epic",
		hidden: false,
		criteria: { type: "league", league: "ouro" },
		points: 400,
	},
];

export const COSMETIC_ITEM_SPECS: readonly CosmeticItemSpec[] = [
	// Avatars (5 — exatamente os arquivos em assets/game/avatars)
	{
		code: "avatar_cavaleiro_de_brasas",
		kind: "avatar",
		name: "Cavaleiro de Brasas",
		description: "Avatar inicial forjado na precisão aritmética.",
		svgRelativePath: "avatars/avatar_cavaleiro_de_brasas.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "default" },
		metadata: { family: "estrategista" },
	},
	{
		code: "avatar_guardiao_verde",
		kind: "avatar",
		name: "Guardião Verde",
		description: "Avatar de consistência e equilíbrio numérico.",
		svgRelativePath: "avatars/avatar_guardiao_verde.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "default" },
		metadata: { family: "explorador" },
	},
	{
		code: "avatar_chapeleiro_arcano",
		kind: "avatar",
		name: "Chapeleiro Arcano",
		description: "Avatar dos exploradores de padrões e sequências.",
		svgRelativePath: "avatars/avatar_chapeleiro_arcano.svg",
		rarity: "uncommon",
		priceSparks: 120,
		unlockCriteria: {
			type: "sparks_or_achievement",
			achievementCode: "puzzle_solver",
		},
		metadata: { family: "cacador_de_padroes" },
	},
	{
		code: "avatar_furia_rubra",
		kind: "avatar",
		name: "Fúria Rubra",
		description: "Avatar competitivo forjado nos duelos do Gauss.",
		svgRelativePath: "avatars/avatar_furia_rubra.svg",
		rarity: "rare",
		priceSparks: 250,
		unlockCriteria: {
			type: "sparks_or_achievement",
			achievementCode: "duel_first_win",
		},
		metadata: { family: "competidor" },
	},
	{
		code: "avatar_sentinela_de_ouro",
		kind: "avatar",
		name: "Sentinela de Ouro",
		description: "Avatar lendário reservado aos mestres do domínio.",
		svgRelativePath: "avatars/avatar_sentinela_de_ouro.svg",
		rarity: "epic",
		priceSparks: 500,
		unlockCriteria: {
			type: "sparks_or_achievement",
			achievementCode: "league_ouro",
		},
		metadata: { family: "mentor" },
	},

	// Badges (6 — assets/game/badges)
	{
		code: "badge_first_step",
		kind: "badge",
		name: "Primeiro Passo",
		description: "Emblema de um caminho iniciado.",
		svgRelativePath: "badges/badge_first_step.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: {
			type: "achievement",
			achievementCode: "placement_completed",
		},
		metadata: {},
	},
	{
		code: "badge_daily_thinker",
		kind: "badge",
		name: "Pensador Constante",
		description: "Emblema de disciplina e prática diária.",
		svgRelativePath: "badges/badge_daily_thinker.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "streak_7" },
		metadata: {},
	},
	{
		code: "badge_pattern_seeker",
		kind: "badge",
		name: "Caçador de Padrões",
		description: "Emblema de quem decifra regularidades e sequências.",
		svgRelativePath: "badges/badge_pattern_seeker.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "puzzle_solver" },
		metadata: {},
	},
	{
		code: "badge_estimation_precision",
		kind: "badge",
		name: "Estimador Preciso",
		description: "Emblema de precisão apurada em estimativas.",
		svgRelativePath: "badges/badge_estimation_precision.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "sharp_estimator" },
		metadata: {},
	},
	{
		code: "badge_arithmetic_master",
		kind: "badge",
		name: "Mestre da Aritmética",
		description: "Emblema de domínio em aritmética mental.",
		svgRelativePath: "badges/badge_arithmetic_master.svg",
		rarity: "rare",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "area_ari_master" },
		metadata: {},
	},
	{
		code: "badge_gauss_legacy",
		kind: "badge",
		name: "Legado de Gauss",
		description: "Emblema de excelência matemática no Gauss.",
		svgRelativePath: "badges/badge_gauss_legacy.svg",
		rarity: "epic",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "league_ouro" },
		metadata: {},
	},

	// Frames (6 — assets/game/frames)
	{
		code: "frame_simple",
		kind: "frame",
		name: "Moldura Simples",
		description: "Moldura clássica para o avatar do jogador.",
		svgRelativePath: "frames/frame_simple.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "default" },
		metadata: {},
	},
	{
		code: "frame_bronze",
		kind: "frame",
		name: "Moldura Bronze",
		description: "Moldura metálica para primeiros marcos.",
		svgRelativePath: "frames/frame_bronze.svg",
		rarity: "common",
		priceSparks: 80,
		unlockCriteria: { type: "sparks" },
		metadata: {},
	},
	{
		code: "frame_silver",
		kind: "frame",
		name: "Moldura Prata",
		description: "Moldura prateada de evolução consistente.",
		svgRelativePath: "frames/frame_silver.svg",
		rarity: "uncommon",
		priceSparks: 180,
		unlockCriteria: { type: "sparks" },
		metadata: {},
	},
	{
		code: "frame_gold",
		kind: "frame",
		name: "Moldura Ouro",
		description: "Moldura dourada para jogadores de destaque.",
		svgRelativePath: "frames/frame_gold.svg",
		rarity: "rare",
		priceSparks: 320,
		unlockCriteria: { type: "sparks" },
		metadata: {},
	},
	{
		code: "frame_spiral",
		kind: "frame",
		name: "Moldura Espiral",
		description: "Moldura inspirada em proporções e espirais matemáticas.",
		svgRelativePath: "frames/frame_spiral.svg",
		rarity: "epic",
		priceSparks: 450,
		unlockCriteria: { type: "sparks" },
		metadata: {},
	},
	{
		code: "frame_infinity",
		kind: "frame",
		name: "Moldura Infinito",
		description: "Moldura lendária do pensamento contínuo.",
		svgRelativePath: "frames/frame_infinity.svg",
		rarity: "legendary",
		priceSparks: 700,
		unlockCriteria: { type: "sparks" },
		metadata: {},
	},

	// Ranks / Patentes (9 — assets/game/rank)
	{
		code: "rank_observer",
		kind: "rank",
		name: "Observador",
		description: "Insígnia da patente Observador.",
		svgRelativePath: "rank/rank_observer.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "patent", patent: "observador", minMastery: 0.05 },
		metadata: { patent: "observador", order: 1 },
	},
	{
		code: "rank_numeric_apprentice",
		kind: "rank",
		name: "Aprendiz Numérico",
		description: "Insígnia da patente Aprendiz Numérico.",
		svgRelativePath: "rank/rank_numeric_apprentice.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: {
			type: "patent",
			patent: "aprendiz_numerico",
			minMastery: 0.15,
		},
		metadata: { patent: "aprendiz_numerico", order: 2 },
	},
	{
		code: "rank_calculator",
		kind: "rank",
		name: "Calculista",
		description: "Insígnia da patente Calculista.",
		svgRelativePath: "rank/rank_calculator.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "patent", patent: "calculista", minMastery: 0.3 },
		metadata: { patent: "calculista", order: 3 },
	},
	{
		code: "rank_strategist",
		kind: "rank",
		name: "Estrategista",
		description: "Insígnia da patente Estrategista.",
		svgRelativePath: "rank/rank_strategist.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: {
			type: "patent",
			patent: "estrategista",
			minMastery: 0.45,
		},
		metadata: { patent: "estrategista", order: 4 },
	},
	{
		code: "rank_analyst",
		kind: "rank",
		name: "Analista",
		description: "Insígnia da patente Analista.",
		svgRelativePath: "rank/rank_analyst.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "patent", patent: "analista", minMastery: 0.6 },
		metadata: { patent: "analista", order: 5 },
	},
	{
		code: "rank_investigator",
		kind: "rank",
		name: "Investigador",
		description: "Insígnia da patente Investigador.",
		svgRelativePath: "rank/rank_investigator.svg",
		rarity: "rare",
		priceSparks: 0,
		unlockCriteria: {
			type: "patent",
			patent: "investigador",
			minMastery: 0.72,
		},
		metadata: { patent: "investigador", order: 6 },
	},
	{
		code: "rank_pattern_master",
		kind: "rank",
		name: "Mestre do Padrão",
		description: "Insígnia da patente Mestre do Padrão.",
		svgRelativePath: "rank/rank_pattern_master.svg",
		rarity: "rare",
		priceSparks: 0,
		unlockCriteria: {
			type: "patent",
			patent: "mestre_do_padrao",
			minMastery: 0.82,
		},
		metadata: { patent: "mestre_do_padrao", order: 7 },
	},
	{
		code: "rank_quantitative_thinker",
		kind: "rank",
		name: "Pensador Quantitativo",
		description: "Insígnia da patente Pensador Quantitativo.",
		svgRelativePath: "rank/rank_quantitative_thinker.svg",
		rarity: "epic",
		priceSparks: 0,
		unlockCriteria: {
			type: "patent",
			patent: "pensador_quantitativo",
			minMastery: 0.9,
		},
		metadata: { patent: "pensador_quantitativo", order: 8 },
	},
	{
		code: "rank_gauss_sage",
		kind: "rank",
		name: "Sábio de Gauss",
		description: "Insígnia da patente Sábio de Gauss.",
		svgRelativePath: "rank/rank_gauss_sage.svg",
		rarity: "legendary",
		priceSparks: 0,
		unlockCriteria: {
			type: "patent",
			patent: "sabio_de_gauss",
			minMastery: 0.96,
		},
		metadata: { patent: "sabio_de_gauss", order: 9 },
	},

	// Reward icons (6 — assets/game/reward)
	{
		code: "reward_xp",
		kind: "reward_icon",
		name: "Ganho de XP",
		description: "Ícone de recompensa de experiência.",
		svgRelativePath: "reward/reward_xp.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "system" },
		metadata: {},
	},
	{
		code: "reward_spark_common",
		kind: "reward_icon",
		name: "Faíscas",
		description: "Ícone da moeda interna Faíscas.",
		svgRelativePath: "reward/reward_spark_common.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "system" },
		metadata: {},
	},
	{
		code: "reward_review",
		kind: "reward_icon",
		name: "Revisão Concluída",
		description: "Ícone de recuperação e revisão de habilidade.",
		svgRelativePath: "reward/reward_review.svg",
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "system" },
		metadata: {},
	},
	{
		code: "reward_personal_record",
		kind: "reward_icon",
		name: "Recorde Pessoal",
		description: "Ícone de superação de recorde pessoal.",
		svgRelativePath: "reward/reward_personal_record.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "system" },
		metadata: {},
	},
	{
		code: "reward_unlock",
		kind: "reward_icon",
		name: "Desbloqueio",
		description: "Ícone de desbloqueio de conquista ou trilha.",
		svgRelativePath: "reward/reward_unlock.svg",
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "system" },
		metadata: {},
	},
	{
		code: "reward_new_item",
		kind: "reward_icon",
		name: "Novo Item",
		description: "Ícone de novo item adicionado ao inventário.",
		svgRelativePath: "reward/reward_new_item.svg",
		rarity: "rare",
		priceSparks: 0,
		unlockCriteria: { type: "system" },
		metadata: {},
	},

	// Titles (6 — seção 7 do doc)
	{
		code: "title_number_explorer",
		kind: "title",
		name: "Explorador de Números",
		description: "Título inicial para quem iniciou a jornada no Gauss.",
		svgRelativePath: null,
		rarity: "common",
		priceSparks: 0,
		unlockCriteria: { type: "default" },
		metadata: {},
	},
	{
		code: "title_pattern_hunter",
		kind: "title",
		name: "Caçador de Padrões",
		description: "Título para quem domina sequências e quebra-cabeças.",
		svgRelativePath: null,
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "puzzle_solver" },
		metadata: {},
	},
	{
		code: "title_strategist",
		kind: "title",
		name: "Estrategista",
		description: "Título de quem escolhe caminhos inteligentes de cálculo.",
		svgRelativePath: null,
		rarity: "uncommon",
		priceSparks: 150,
		unlockCriteria: { type: "sparks" },
		metadata: {},
	},
	{
		code: "title_precision_estimator",
		kind: "title",
		name: "Estimador Preciso",
		description: "Título para mestres da aproximação e senso numérico.",
		svgRelativePath: null,
		rarity: "uncommon",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "sharp_estimator" },
		metadata: {},
	},
	{
		code: "title_mental_architect",
		kind: "title",
		name: "Arquiteto Mental",
		description: "Título concedido por domínio em aritmética mental.",
		svgRelativePath: null,
		rarity: "rare",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "area_ari_master" },
		metadata: {},
	},
	{
		code: "title_gauss_heir",
		kind: "title",
		name: "Herdeiro de Gauss",
		description: "Título prestigiado da Liga Ouro.",
		svgRelativePath: null,
		rarity: "epic",
		priceSparks: 0,
		unlockCriteria: { type: "achievement", achievementCode: "league_ouro" },
		metadata: {},
	},
];

export function loadCosmeticItemSeeds(
	assetsGameDir = resolve(import.meta.dirname, "../../../assets/game"),
): CosmeticItemSeed[] {
	return COSMETIC_ITEM_SPECS.map((spec) => {
		const svg = spec.svgRelativePath
			? sanitizeSvg(
					readFileSync(resolve(assetsGameDir, spec.svgRelativePath), "utf-8"),
					spec.svgRelativePath,
				)
			: "";

		return {
			code: spec.code,
			kind: spec.kind,
			name: spec.name,
			description: spec.description,
			svg,
			rarity: spec.rarity,
			priceSparks: spec.priceSparks,
			unlockCriteria: spec.unlockCriteria,
			metadata: spec.metadata,
			enabled: true,
		};
	});
}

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
