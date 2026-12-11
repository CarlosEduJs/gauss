import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { gcd } from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";

type ComparisonSymbol = "<" | ">" | "=";

interface Profile {
	minPossible: number;
	maxPossible: number;
	equalChance: number;
	maxDifference: number | null;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minPossible: 4,
		maxPossible: 12,
		equalChance: 0.25,
		maxDifference: null,
	},
	basico: {
		minPossible: 5,
		maxPossible: 20,
		equalChance: 0.25,
		maxDifference: null,
	},
	intermediario: {
		minPossible: 6,
		maxPossible: 35,
		equalChance: 0.3,
		maxDifference: 0.25,
	},
	avancado: {
		minPossible: 8,
		maxPossible: 60,
		equalChance: 0.3,
		maxDifference: 0.15,
	},
	superior: {
		minPossible: 10,
		maxPossible: 100,
		equalChance: 0.3,
		maxDifference: 0.08,
	},
};

function dimensionsFor(
	level: Level,
	posA: number,
	posB: number,
	relation: ComparisonSymbol,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(Math.max(posA, posB)),
		estrutura: clampDimension(relation === "=" ? 4 : 3),
		etapas: 3,
		reagrupamento: clampDimension(Math.max(posA, posB) >= 25 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(relation === "=" ? 4 : 3),
		dependencias: 3,
	};
}

function buildProbComparison(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const wantEqual = rng.chance(profile.equalChance);

	let favA = 0;
	let posA = 0;
	let favB = 0;
	let posB = 0;

	if (wantEqual) {
		const basePos = rng.int(2, Math.floor(profile.maxPossible / 2));
		const baseFav = rng.int(1, basePos - 1);
		const d = gcd(baseFav, basePos);
		const rFav = baseFav / d;
		const rPos = basePos / d;
		const maxK = Math.floor(profile.maxPossible / rPos);
		if (maxK < 2) {
			return null;
		}
		const minK = Math.max(1, Math.ceil(profile.minPossible / rPos));
		if (maxK - minK < 1) {
			return null;
		}
		const k1 = rng.int(minK, maxK);
		const k2 = rng.int(minK, maxK);
		if (k1 === k2) {
			return null;
		}
		favA = rFav * k1;
		posA = rPos * k1;
		favB = rFav * k2;
		posB = rPos * k2;
	} else {
		posA = rng.int(profile.minPossible, profile.maxPossible);
		posB = rng.int(profile.minPossible, profile.maxPossible);
		if (posA === posB) {
			return null;
		}
		favA = rng.int(1, posA - 1);
		favB = rng.int(1, posB - 1);
		if (favA * posB === favB * posA) {
			return null;
		}
		if (profile.maxDifference !== null) {
			const diff = Math.abs(favA / posA - favB / posB);
			if (diff > profile.maxDifference) {
				return null;
			}
		}
	}

	const prodA = favA * posB;
	const prodB = favB * posA;
	const relation: ComparisonSymbol =
		prodA === prodB ? "=" : prodA < prodB ? "<" : ">";
	const distractors = (["<", ">", "="] as const).filter(
		(sym) => sym !== relation,
	);

	return makeExercise({
		generatorId: "GER-EST-004",
		skillId: "est.comparacao-de-probabilidades",
		level,
		parameters: {
			fav_a: favA,
			pos_a: posA,
			fav_b: favB,
			pos_b: posB,
			relacao: relation,
			max_possiveis: profile.maxPossible,
		},
		dimensions: dimensionsFor(level, posA, posB, relation),
		statement: `Compare a chance de sucesso na Urna A (${formatNumber(favA)} em ${formatNumber(posA)}) com a Urna B (${formatNumber(favB)} em ${formatNumber(posB)}): Urna A [?] Urna B.`,
		answerType: "comparison_symbol",
		expectedAnswer: relation,
		acceptedAnswers: [],
		distractors: [...distractors],
		explanation: `A chance de A é ${formatNumber(favA)}/${formatNumber(posA)} e a de B é ${formatNumber(favB)}/${formatNumber(posB)}. Comparando por produtos cruzados (${formatNumber(favA)} × ${formatNumber(posB)} = ${formatNumber(prodA)} e ${formatNumber(favB)} × ${formatNumber(posA)} = ${formatNumber(prodB)}), temos ${formatNumber(favA)}/${formatNumber(posA)} ${relation} ${formatNumber(favB)}/${formatNumber(posB)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `est:comp-prob:${favA}:${posA}:${favB}:${posB}`,
	});
}

export const statisticsProbComparisonGenerator: Generator = {
	id: "GER-EST-004",
	skillId: "est.comparacao-de-probabilidades",
	name: "Comparação de probabilidades",
	generate(level, options) {
		return runGeneration("GER-EST-004", level, options, buildProbComparison);
	},
};
