import type { Patent } from "@gauss/db";

export const XP_RULES = {
	correctAnswer: 5,
	reviewAnswer: 7,
	aboveLevelAnswer: 8,
	practiceComplete: 20,
	trackComplete: 100,
	dailyChallenge: 30,
	personalRecord: 25,
	weakSpotRecovered: 40,
} as const;

export const SPARKS_RULES = {
	trackComplete: 25,
	dailyChallenge: 15,
	weakSpotRecovered: 20,
	achievementByRarity: {
		common: 10,
		uncommon: 20,
		rare: 35,
		epic: 60,
		legendary: 100,
	},
} as const;

export interface PatentDefinition {
	code: Patent;
	label: string;
	minMastery: number;
	rankItemCode: string;
}

export const PATENT_DEFINITIONS: readonly PatentDefinition[] = [
	{
		code: "observador",
		label: "Observador",
		minMastery: 0.05,
		rankItemCode: "rank_observer",
	},
	{
		code: "aprendiz_numerico",
		label: "Aprendiz Numérico",
		minMastery: 0.15,
		rankItemCode: "rank_numeric_apprentice",
	},
	{
		code: "calculista",
		label: "Calculista",
		minMastery: 0.3,
		rankItemCode: "rank_calculator",
	},
	{
		code: "estrategista",
		label: "Estrategista",
		minMastery: 0.45,
		rankItemCode: "rank_strategist",
	},
	{
		code: "analista",
		label: "Analista",
		minMastery: 0.6,
		rankItemCode: "rank_analyst",
	},
	{
		code: "investigador",
		label: "Investigador",
		minMastery: 0.72,
		rankItemCode: "rank_investigator",
	},
	{
		code: "mestre_do_padrao",
		label: "Mestre do Padrão",
		minMastery: 0.82,
		rankItemCode: "rank_pattern_master",
	},
	{
		code: "pensador_quantitativo",
		label: "Pensador Quantitativo",
		minMastery: 0.9,
		rankItemCode: "rank_quantitative_thinker",
	},
	{
		code: "sabio_de_gauss",
		label: "Sábio de Gauss",
		minMastery: 0.96,
		rankItemCode: "rank_gauss_sage",
	},
] as const;

const PATENT_INDEX = new Map<Patent, number>(
	PATENT_DEFINITIONS.map((item, idx) => [item.code, idx]),
);

const DEFAULT_PATENT_DEFINITION: PatentDefinition = {
	code: "observador",
	label: "Observador",
	minMastery: 0.05,
	rankItemCode: "rank_observer",
};

export function getPatentDefinition(patent: Patent): PatentDefinition {
	const idx = PATENT_INDEX.get(patent) ?? 0;
	return PATENT_DEFINITIONS[idx] ?? DEFAULT_PATENT_DEFINITION;
}

export function getNextPatentDefinition(
	patent: Patent,
): PatentDefinition | null {
	const idx = PATENT_INDEX.get(patent) ?? 0;
	return PATENT_DEFINITIONS[idx + 1] ?? null;
}

/**
 * Calcula a patente correspondente ao domínio médio, garantindo que o jogador
 * nunca regrida de patente por uma sessão ruim.
 */
export function resolvePatentWithoutRegression(
	currentPatent: Patent,
	overallMastery: number,
): Patent {
	let computed: Patent = "observador";
	for (const def of PATENT_DEFINITIONS) {
		if (overallMastery >= def.minMastery) {
			computed = def.code;
		}
	}

	const currentIdx = PATENT_INDEX.get(currentPatent) ?? 0;
	const computedIdx = PATENT_INDEX.get(computed) ?? 0;
	return computedIdx > currentIdx ? computed : currentPatent;
}

export function computeExerciseXp(input: {
	correct: boolean;
	isReview: boolean;
	isAboveLevel: boolean;
}): number {
	if (!input.correct) {
		return 0;
	}
	if (input.isAboveLevel) {
		return XP_RULES.aboveLevelAnswer;
	}
	if (input.isReview) {
		return XP_RULES.reviewAnswer;
	}
	return XP_RULES.correctAnswer;
}

export function computeAchievementSparks(rarity: string): number {
	const table = SPARKS_RULES.achievementByRarity as Record<string, number>;
	return table[rarity] ?? SPARKS_RULES.achievementByRarity.common;
}
