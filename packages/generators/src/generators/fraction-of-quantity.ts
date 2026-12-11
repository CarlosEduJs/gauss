import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import {
	type Fraction,
	formatFraction,
	gcd,
	simplifyFraction,
} from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { integerDistractorsFromCandidates } from "./fraction-shared";

type FractionType = "propria" | "impropria";
type Simplification = "nunca" | "opcional" | "obrigatoria";

interface Profile {
	minDenominator: number;
	maxDenominator: number;
	fractionTypes: readonly FractionType[];
	maxQuantity: number;
	minFactor: number;
	maxFactor: number;
	maxResult: number;
	simplification: Simplification;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minDenominator: 2,
		maxDenominator: 5,
		fractionTypes: ["propria"],
		maxQuantity: 40,
		minFactor: 2,
		maxFactor: 8,
		maxResult: 20,
		simplification: "nunca",
	},
	basico: {
		minDenominator: 2,
		maxDenominator: 10,
		fractionTypes: ["propria"],
		maxQuantity: 100,
		minFactor: 2,
		maxFactor: 10,
		maxResult: 50,
		simplification: "opcional",
	},
	intermediario: {
		minDenominator: 3,
		maxDenominator: 12,
		fractionTypes: ["propria"],
		maxQuantity: 500,
		minFactor: 2,
		maxFactor: 20,
		maxResult: 200,
		simplification: "opcional",
	},
	avancado: {
		minDenominator: 4,
		maxDenominator: 20,
		fractionTypes: ["propria", "impropria"],
		maxQuantity: 2000,
		minFactor: 2,
		maxFactor: 50,
		maxResult: 1000,
		simplification: "obrigatoria",
	},
	superior: {
		minDenominator: 5,
		maxDenominator: 50,
		fractionTypes: ["propria", "impropria"],
		maxQuantity: 10000,
		minFactor: 2,
		maxFactor: 100,
		maxResult: 5000,
		simplification: "opcional",
	},
};

function shouldSimplify(rng: Rng, simplification: Simplification): boolean {
	if (simplification === "nunca") {
		return false;
	}
	if (simplification === "obrigatoria") {
		return true;
	}
	return rng.chance(0.5);
}

function chooseNumerator(
	rng: Rng,
	denominator: number,
	type: FractionType,
	simplifiable: boolean,
): number | null {
	const min = type === "propria" ? 1 : denominator + 1;
	const max = type === "propria" ? denominator - 1 : denominator * 2 - 1;
	const candidates: number[] = [];
	for (let numerator = min; numerator <= max; numerator++) {
		const reduced = gcd(numerator, denominator) === 1;
		if (simplifiable ? !reduced : reduced) {
			candidates.push(numerator);
		}
	}
	return candidates.length === 0 ? null : rng.pick(candidates);
}

function buildFractionOfQuantity(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const denominator = rng.int(profile.minDenominator, profile.maxDenominator);
	const type = rng.pick(profile.fractionTypes);
	const simplifiable = shouldSimplify(rng, profile.simplification);
	const numerator = chooseNumerator(rng, denominator, type, simplifiable);
	if (numerator === null) {
		return null;
	}

	const maxFactor = Math.min(
		profile.maxFactor,
		Math.floor(profile.maxQuantity / denominator),
		Math.floor(profile.maxResult / numerator),
	);
	if (maxFactor < profile.minFactor) {
		return null;
	}
	const factor = rng.int(profile.minFactor, maxFactor);
	const quantity = denominator * factor;
	const result = numerator * factor;
	if (quantity > profile.maxQuantity || result > profile.maxResult) {
		return null;
	}

	const fraction: Fraction = { numerator, denominator };
	const simplified = simplifyFraction(fraction);
	const dimensions: DifficultyDimensions = {
		magnitude: magnitudeScore(Math.max(quantity, result)),
		estrutura: clampDimension(
			type === "impropria" ? 3 : 1 + (simplifiable ? 1 : 0),
		),
		etapas: clampDimension(
			2 + (type === "impropria" ? 1 : 0) + (simplifiable ? 1 : 0),
		),
		reagrupamento: clampDimension(simplifiable ? 2 : 1),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(
			1 + (type === "impropria" ? 1 : 0) + (simplifiable ? 1 : 0),
		),
		dependencias: clampDimension(2 + (simplifiable ? 1 : 0)),
	};

	const explanation = buildExplanation(
		fraction,
		quantity,
		result,
		simplifiable,
	);

	return makeExercise({
		generatorId: "GER-FRA-001",
		skillId: "rel.fracoes",
		level,
		parameters: {
			numerador: numerator,
			denominador: denominator,
			quantidade: quantity,
			fator_escala: factor,
			parte: factor,
			resultado: result,
			tipo_fracao: type,
			simplificavel: simplifiable,
			numerador_simplificado: simplified.numerator,
			denominador_simplificado: simplified.denominator,
			max_denominador: profile.maxDenominator,
			max_quantidade: profile.maxQuantity,
			max_resultado: profile.maxResult,
		},
		dimensions,
		statement: `Quanto é ${formatFraction(fraction)} de ${formatNumber(quantity)}?`,
		answerType: "integer",
		expectedAnswer: result,
		distractors: integerDistractorsFromCandidates(
			result,
			[
				result + factor,
				result - factor,
				quantity / numerator,
				quantity - result,
				quantity / denominator,
				result + 1,
				result - 1,
				result + numerator,
				result - numerator,
			],
			rng,
		),
		explanation,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `fracao-quantidade:${formatFraction(fraction)}:${quantity}`,
	});
}

function buildExplanation(
	fraction: Fraction,
	quantity: number,
	result: number,
	simplifiable: boolean,
): string {
	const reference = simplifiable ? simplifyFraction(fraction) : fraction;
	const prefix = simplifiable
		? `Simplifique ${formatFraction(fraction)} para ${formatFraction(reference)}. `
		: "";
	const unit = quantity / reference.denominator;
	return `${prefix}Divida ${formatNumber(quantity)} por ${formatNumber(reference.denominator)}: ${formatNumber(quantity)} ÷ ${formatNumber(reference.denominator)} = ${formatNumber(unit)}. Depois multiplique por ${formatNumber(reference.numerator)}: ${formatNumber(unit)} × ${formatNumber(reference.numerator)} = ${formatNumber(result)}.`;
}

export const fractionOfQuantityGenerator: Generator = {
	id: "GER-FRA-001",
	skillId: "rel.fracoes",
	name: "Fração de uma quantidade",
	generate(level, options) {
		return runGeneration(
			"GER-FRA-001",
			level,
			options,
			buildFractionOfQuantity,
		);
	},
};
