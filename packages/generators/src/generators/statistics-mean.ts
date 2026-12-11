import {
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	trimDecimal,
} from "../decimals";
import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { decimalDistractors } from "./decimal-shared";

type MeanType = "media_direta" | "termo_ausente";

interface Profile {
	types: readonly MeanType[];
	minCount: number;
	maxCount: number;
	minVal: number;
	maxVal: number;
	maxMeanScale: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["media_direta"],
		minCount: 3,
		maxCount: 3,
		minVal: 2,
		maxVal: 20,
		maxMeanScale: 0,
	},
	basico: {
		types: ["media_direta", "termo_ausente"],
		minCount: 3,
		maxCount: 4,
		minVal: 4,
		maxVal: 40,
		maxMeanScale: 0,
	},
	intermediario: {
		types: ["media_direta", "termo_ausente"],
		minCount: 4,
		maxCount: 5,
		minVal: 5,
		maxVal: 80,
		maxMeanScale: 0,
	},
	avancado: {
		types: ["media_direta", "termo_ausente"],
		minCount: 4,
		maxCount: 5,
		minVal: 10,
		maxVal: 150,
		maxMeanScale: 1,
	},
	superior: {
		types: ["media_direta", "termo_ausente"],
		minCount: 4,
		maxCount: 6,
		minVal: 15,
		maxVal: 300,
		maxMeanScale: 2,
	},
};

function dimensionsFor(
	level: Level,
	type: MeanType,
	maxValue: number,
	count: number,
	meanScale: number,
): DifficultyDimensions {
	const missingTerm = type === "termo_ausente";
	return {
		magnitude: magnitudeScore(maxValue * count),
		estrutura: clampDimension(missingTerm ? 4 : 2),
		etapas: clampDimension((missingTerm ? 3 : 2) + (count >= 5 ? 1 : 0)),
		reagrupamento: clampDimension(meanScale > 0 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(missingTerm ? 3 : 2),
		dependencias: 3,
	};
}

function buildMean(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const count = rng.int(profile.minCount, profile.maxCount);

	const values = Array.from({ length: count }, () =>
		rng.int(profile.minVal, profile.maxVal),
	);
	if (new Set(values).size < 2) {
		return null;
	}
	const sum = values.reduce((acc, value) => acc + value, 0);
	const scaledMeanNumerator = sum * pow10(profile.maxMeanScale);
	if (scaledMeanNumerator % count !== 0) {
		return null;
	}

	const mean: ScaledDecimal = trimDecimal({
		units: scaledMeanNumerator / count,
		scale: profile.maxMeanScale,
	});
	if (mean.scale > profile.maxMeanScale) {
		return null;
	}

	const meanNum = decimalNumber(mean);
	const maxObserved = Math.max(...values);

	if (type === "media_direta") {
		const candidates: ScaledDecimal[] = [
			{ units: sum, scale: 0 },
			{ units: Math.round(sum / Math.max(1, count - 1)), scale: 0 },
			{ units: Math.max(1, Math.round(sum / (count + 1))), scale: 0 },
			{ units: mean.units + pow10(mean.scale), scale: mean.scale },
			{
				units: Math.max(1, mean.units - pow10(mean.scale)),
				scale: mean.scale,
			},
		];

		return makeExercise({
			generatorId: "GER-EST-003",
			skillId: "est.media",
			level,
			parameters: {
				tipo: "media_direta",
				valores: values,
				quantidade: count,
				soma: sum,
				media: meanNum,
				resultado: meanNum,
				max_valor: profile.maxVal,
			},
			dimensions: dimensionsFor(level, type, maxObserved, count, mean.scale),
			statement: `Calcule a média aritmética dos seguintes valores: ${values.map(formatNumber).join(", ")}.`,
			answerType: "decimal",
			expectedAnswer: meanNum,
			acceptedAnswers: [],
			distractors: decimalDistractors(mean, candidates, rng),
			explanation: `A soma dos ${formatNumber(count)} valores é ${formatNumber(sum)}. Dividindo por ${formatNumber(count)}: ${formatNumber(sum)} ÷ ${formatNumber(count)} = ${formatDecimal(mean)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `est:media:dir:${count}:${values.join(",")}`,
		});
	}

	const missingIndex = rng.int(0, count - 1);
	const missingValue = values[missingIndex];
	if (missingValue === undefined) {
		return null;
	}
	const knownValues = values.filter((_, index) => index !== missingIndex);
	const partialSum = sum - missingValue;
	const missingDecimal: ScaledDecimal = { units: missingValue, scale: 0 };

	const candidates: ScaledDecimal[] = [
		mean,
		{ units: partialSum, scale: 0 },
		{
			units: Math.max(1, Math.abs(partialSum - Math.round(meanNum))),
			scale: 0,
		},
		{ units: missingValue + 1, scale: 0 },
		{ units: Math.max(1, missingValue - 1), scale: 0 },
	];

	return makeExercise({
		generatorId: "GER-EST-003",
		skillId: "est.media",
		level,
		parameters: {
			tipo: "termo_ausente",
			valores: values,
			quantidade: count,
			soma: sum,
			media: meanNum,
			resultado: missingValue,
			max_valor: profile.maxVal,
		},
		dimensions: dimensionsFor(level, type, maxObserved, count, mean.scale),
		statement: `A média aritmética de ${formatNumber(count)} valores é ${formatDecimal(mean)}. Sabendo que ${formatNumber(count - 1)} deles são ${knownValues.map(formatNumber).join(", ")}, qual é o valor que falta?`,
		answerType: "decimal",
		expectedAnswer: missingValue,
		acceptedAnswers: [],
		distractors: decimalDistractors(missingDecimal, candidates, rng),
		explanation: `Para que a média de ${formatNumber(count)} valores seja ${formatDecimal(mean)}, a soma total precisa ser ${formatNumber(count)} × ${formatDecimal(mean)} = ${formatNumber(sum)}. Como os demais somam ${formatNumber(partialSum)}, o valor que falta é ${formatNumber(sum)} − ${formatNumber(partialSum)} = ${formatNumber(missingValue)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `est:media:falta:${count}:${sum}:${missingValue}`,
	});
}

export const statisticsMeanGenerator: Generator = {
	id: "GER-EST-003",
	skillId: "est.media",
	name: "Média",
	generate(level, options) {
		return runGeneration("GER-EST-003", level, options, buildMean);
	},
};
