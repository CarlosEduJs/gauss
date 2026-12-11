import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
	trimDecimal,
} from "../decimals";
import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { formatFraction } from "../fractions";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { decimalDistractors } from "./decimal-shared";
import {
	computePercentageOfQuantity,
	formatPercentage,
	HUNDRED_PERCENT,
	percentageToDecimal,
	percentageToFraction,
	randomIntegerPercentage,
	randomScaledPercentage,
} from "./percentage-shared";

type Strategy = "decimal" | "fracao" | "referencia";

interface Profile {
	percentStep: number | null;
	maxPercentScale: number;
	minQuantity: number;
	maxQuantity: number;
	quantityStep: number;
	maxResult: number;
	maxResultScale: number;
	strategies: readonly Strategy[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		percentStep: 10,
		maxPercentScale: 0,
		minQuantity: 10,
		maxQuantity: 100,
		quantityStep: 10,
		maxResult: 100,
		maxResultScale: 0,
		strategies: ["referencia"],
	},
	basico: {
		percentStep: 5,
		maxPercentScale: 0,
		minQuantity: 10,
		maxQuantity: 500,
		quantityStep: 10,
		maxResult: 500,
		maxResultScale: 1,
		strategies: ["referencia", "fracao"],
	},
	intermediario: {
		percentStep: 1,
		maxPercentScale: 0,
		minQuantity: 2,
		maxQuantity: 1000,
		quantityStep: 1,
		maxResult: 1000,
		maxResultScale: 2,
		strategies: ["decimal", "fracao"],
	},
	avancado: {
		percentStep: null,
		maxPercentScale: 1,
		minQuantity: 2,
		maxQuantity: 10000,
		quantityStep: 1,
		maxResult: 10000,
		maxResultScale: 3,
		strategies: ["decimal", "fracao"],
	},
	superior: {
		percentStep: null,
		maxPercentScale: 2,
		minQuantity: 2,
		maxQuantity: 100000,
		quantityStep: 1,
		maxResult: 100000,
		maxResultScale: 4,
		strategies: ["decimal", "fracao", "referencia"],
	},
};

function pickPercentage(rng: Rng, profile: Profile): ScaledDecimal {
	if (profile.percentStep !== null) {
		return randomIntegerPercentage(
			rng,
			profile.percentStep,
			100 - profile.percentStep,
			profile.percentStep,
		);
	}
	return randomScaledPercentage(rng, profile.maxPercentScale, false);
}

function pickQuantity(rng: Rng, profile: Profile): number {
	const minStep = Math.ceil(profile.minQuantity / profile.quantityStep);
	const maxStep = Math.floor(profile.maxQuantity / profile.quantityStep);
	return rng.int(minStep, maxStep) * profile.quantityStep;
}

function buildExplanation(
	strategy: Strategy,
	percent: ScaledDecimal,
	quantity: number,
	result: ScaledDecimal,
): string {
	if (strategy === "decimal") {
		const decimal = percentageToDecimal(percent);
		return `Converta ${formatPercentage(percent)} em decimal: ${formatDecimal(percent)} ÷ 100 = ${formatDecimal(decimal)}. Depois multiplique pela quantidade: ${formatNumber(quantity)} × ${formatDecimal(decimal)} = ${formatDecimal(result)}.`;
	}
	if (strategy === "fracao") {
		const fraction = percentageToFraction(percent);
		return `Escreva ${formatPercentage(percent)} como a fração ${formatFraction(fraction)}. Calcule ${formatFraction(fraction)} de ${formatNumber(quantity)}: ${formatNumber(quantity)} ÷ ${formatNumber(fraction.denominator)} × ${formatNumber(fraction.numerator)} = ${formatDecimal(result)}.`;
	}
	const tenPercent = trimDecimal({ units: quantity, scale: 1 });
	return `Use referências: 10% de ${formatNumber(quantity)} é ${formatDecimal(tenPercent)}. A partir disso, combine as partes necessárias para obter ${formatDecimal(result)}.`;
}

function dimensionsFor(
	level: Level,
	percent: ScaledDecimal,
	quantity: number,
	result: ScaledDecimal,
	strategy: Strategy,
): DifficultyDimensions {
	const hasDecimalResult = result.scale > 0;
	const hasDecimalPercent = percent.scale > 0;
	return {
		magnitude: magnitudeScore(Math.max(quantity, trimDecimal(result).units)),
		estrutura: clampDimension(hasDecimalPercent ? 4 : hasDecimalResult ? 3 : 2),
		etapas: clampDimension(
			strategy === "referencia" && percent.units % 10 === 0 ? 2 : 3,
		),
		reagrupamento: clampDimension(
			hasDecimalResult || hasDecimalPercent ? 3 : 2,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(strategy === "referencia" ? 3 : 2),
		dependencias: clampDimension(hasDecimalPercent ? 4 : 3),
	};
}

function buildPercentageOfQuantity(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const percent = pickPercentage(rng, profile);
	const quantity = pickQuantity(rng, profile);
	if (quantity <= 1 && decimalNumber(percent) <= 1) {
		return null;
	}

	const result = computePercentageOfQuantity(
		percent,
		quantity,
		profile.maxResultScale,
	);
	if (
		result === null ||
		decimalNumber(result) > profile.maxResult ||
		decimalNumber(result) === quantity
	) {
		return null;
	}

	const strategy = rng.pick(profile.strategies);
	const complementPercent = trimDecimal({
		units: HUNDRED_PERCENT.units * pow10(percent.scale) - percent.units,
		scale: percent.scale,
	});
	const complementResult = computePercentageOfQuantity(
		complementPercent,
		quantity,
		4,
	);
	const tenPercent = trimDecimal({ units: quantity, scale: 1 });
	const onePercent = trimDecimal({ units: quantity, scale: 2 });

	const candidates: ScaledDecimal[] = [
		{ units: percent.units * quantity, scale: percent.scale },
		shiftDecimal(result, 1),
		shiftDecimal(result, -1),
		{
			units:
				result.units +
				tenPercent.units * pow10(Math.max(0, result.scale - tenPercent.scale)),
			scale: Math.max(result.scale, tenPercent.scale),
		},
		{
			units:
				result.units +
				onePercent.units * pow10(Math.max(0, result.scale - onePercent.scale)),
			scale: Math.max(result.scale, onePercent.scale),
		},
	];
	if (complementResult !== null) {
		candidates.push(complementResult);
	}

	return makeExercise({
		generatorId: "GER-POR-002",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			percentual: decimalNumber(percent),
			quantidade: quantity,
			resultado: decimalNumber(result),
			casas_decimais: result.scale,
			max_quantidade: profile.maxQuantity,
			max_resultado: profile.maxResult,
			max_casas_decimais: profile.maxResultScale,
			estrategia: strategy,
		},
		dimensions: dimensionsFor(level, percent, quantity, result, strategy),
		statement: `Quanto é ${formatPercentage(percent)} de ${formatNumber(quantity)}?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(result),
		acceptedAnswers: [],
		distractors: decimalDistractors(result, candidates, rng),
		explanation: buildExplanation(strategy, percent, quantity, result),
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:qtd:${formatPercentage(percent)}:${quantity}`,
	});
}

export const percentageOfQuantityGenerator: Generator = {
	id: "GER-POR-002",
	skillId: "rel.porcentagens",
	name: "Porcentagem de uma quantidade",
	generate(level, options) {
		return runGeneration(
			"GER-POR-002",
			level,
			options,
			buildPercentageOfQuantity,
		);
	},
};
