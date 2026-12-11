import {
	decimalNumber,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
	trimDecimal,
} from "../decimals";
import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import { formatNumber } from "../numbers";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import { integerDistractorsFromCandidates } from "./fraction-shared";
import {
	formatPercentage,
	HUNDRED_PERCENT,
	percentageDistractors,
} from "./percentage-shared";

type FrequencyType = "frequencia_absoluta" | "frequencia_relativa";

interface Profile {
	types: readonly FrequencyType[];
	minCategories: number;
	maxCategories: number;
	minTotal: number;
	maxTotal: number;
	maxPercentScale: number;
	percentStep: number | null;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["frequencia_absoluta"],
		minCategories: 3,
		maxCategories: 3,
		minTotal: 10,
		maxTotal: 30,
		maxPercentScale: 0,
		percentStep: null,
	},
	basico: {
		types: ["frequencia_absoluta", "frequencia_relativa"],
		minCategories: 3,
		maxCategories: 4,
		minTotal: 20,
		maxTotal: 50,
		maxPercentScale: 0,
		percentStep: 5,
	},
	intermediario: {
		types: ["frequencia_absoluta", "frequencia_relativa"],
		minCategories: 4,
		maxCategories: 4,
		minTotal: 20,
		maxTotal: 100,
		maxPercentScale: 0,
		percentStep: 1,
	},
	avancado: {
		types: ["frequencia_absoluta", "frequencia_relativa"],
		minCategories: 4,
		maxCategories: 4,
		minTotal: 40,
		maxTotal: 200,
		maxPercentScale: 1,
		percentStep: null,
	},
	superior: {
		types: ["frequencia_absoluta", "frequencia_relativa"],
		minCategories: 4,
		maxCategories: 4,
		minTotal: 80,
		maxTotal: 500,
		maxPercentScale: 2,
		percentStep: null,
	},
};

const LABELS = ["A", "B", "C", "D"] as const;

function splitTotal(rng: Rng, total: number, count: number): number[] | null {
	if (total < count * 2) {
		return null;
	}
	const parts: number[] = [];
	let remaining = total;
	for (let index = 0; index < count - 1; index++) {
		const maxPart = remaining - (count - 1 - index) * 2;
		if (maxPart < 2) {
			return null;
		}
		const part = rng.int(2, maxPart);
		parts.push(part);
		remaining -= part;
	}
	parts.push(remaining);
	return rng.shuffle(parts);
}

function dimensionsFor(
	level: Level,
	type: FrequencyType,
	total: number,
	scale: number,
): DifficultyDimensions {
	const isRelative = type === "frequencia_relativa";
	return {
		magnitude: magnitudeScore(total),
		estrutura: clampDimension(isRelative ? 3 : 2),
		etapas: clampDimension(isRelative ? 3 : 2),
		reagrupamento: clampDimension(scale > 0 ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(isRelative ? 3 : 2),
		dependencias: clampDimension(isRelative ? 3 : 2),
	};
}

function buildFrequency(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const categoryCount = rng.int(profile.minCategories, profile.maxCategories);
	const total = rng.int(profile.minTotal, profile.maxTotal);
	const counts = splitTotal(rng, total, categoryCount);
	if (counts === null) {
		return null;
	}

	const targetIndex = rng.int(0, categoryCount - 1);
	const targetCount = counts[targetIndex];
	const targetLabel = LABELS[targetIndex];
	if (targetCount === undefined || targetLabel === undefined) {
		return null;
	}

	if (type === "frequencia_absoluta") {
		const otherSum = total - targetCount;
		const listed = counts
			.map((count, index) =>
				index === targetIndex
					? null
					: `${LABELS[index]}: ${formatNumber(count)}`,
			)
			.filter((item): item is string => item !== null)
			.join(", ");

		const candidates = [
			total,
			otherSum,
			targetCount + 1,
			targetCount - 1,
			targetCount + 2,
			targetCount - 2,
		];

		return makeExercise({
			generatorId: "GER-EST-002",
			skillId: "est.frequencia",
			level,
			parameters: {
				tipo: "frequencia_absoluta",
				contagens: counts,
				indice_alvo: targetIndex,
				total,
				resultado: targetCount,
				max_total: profile.maxTotal,
			},
			dimensions: dimensionsFor(level, type, total, 0),
			statement: `Em uma pesquisa com ${formatNumber(total)} registros, as ocorrências conhecidas foram ${listed}. Quantas ocorrências teve a categoria ${targetLabel}?`,
			answerType: "integer",
			expectedAnswer: targetCount,
			acceptedAnswers: [],
			distractors: integerDistractorsFromCandidates(
				targetCount,
				candidates,
				rng,
				3,
				1,
			),
			explanation: `O total de registros é ${formatNumber(total)} e a soma das demais categorias é ${formatNumber(otherSum)}. Logo, a categoria ${targetLabel} tem ${formatNumber(total)} − ${formatNumber(otherSum)} = ${formatNumber(targetCount)} ocorrências.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `est:freq:abs:${counts.join(",")}:${targetIndex}`,
		});
	}

	// frequencia_relativa: must yield exact finite percentage with scale <= maxPercentScale
	const numerator = targetCount * 100 * pow10(profile.maxPercentScale);
	if (numerator % total !== 0) {
		return null;
	}
	const rawUnits = numerator / total;
	const percent: ScaledDecimal = trimDecimal({
		units: rawUnits,
		scale: profile.maxPercentScale,
	});
	if (
		percent.units <= 0 ||
		percent.scale > profile.maxPercentScale ||
		decimalNumber(percent) >= 100
	) {
		return null;
	}
	if (
		profile.percentStep !== null &&
		(percent.scale > 0 || percent.units % profile.percentStep !== 0)
	) {
		return null;
	}

	const complement: ScaledDecimal = trimDecimal({
		units: HUNDRED_PERCENT.units * pow10(percent.scale) - percent.units,
		scale: percent.scale,
	});
	const candidates: ScaledDecimal[] = [
		{ units: targetCount, scale: 0 },
		complement,
		shiftDecimal(percent, 1),
		shiftDecimal(percent, -1),
	];

	return makeExercise({
		generatorId: "GER-EST-002",
		skillId: "est.frequencia",
		level,
		parameters: {
			tipo: "frequencia_relativa",
			contagens: counts,
			indice_alvo: targetIndex,
			total,
			resultado: decimalNumber(percent),
			max_total: profile.maxTotal,
		},
		dimensions: dimensionsFor(level, type, total, percent.scale),
		statement: `Em um total de ${formatNumber(total)} observações, a categoria ${targetLabel} apareceu ${formatNumber(targetCount)} vezes. Qual é a frequência relativa dessa categoria (em porcentagem)?`,
		answerType: "percentage",
		expectedAnswer: decimalNumber(percent),
		acceptedAnswers: [],
		distractors: percentageDistractors(
			percent,
			candidates,
			rng,
			profile.maxPercentScale,
		),
		explanation: `A categoria ${targetLabel} teve ${formatNumber(targetCount)} ocorrências de um total de ${formatNumber(total)}: ${formatNumber(targetCount)} ÷ ${formatNumber(total)} × 100 = ${formatPercentage(percent)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `est:freq:rel:${targetCount}:${total}`,
	});
}

export const statisticsFrequencyGenerator: Generator = {
	id: "GER-EST-002",
	skillId: "est.frequencia",
	name: "Frequência",
	generate(level, options) {
		return runGeneration("GER-EST-002", level, options, buildFrequency);
	},
};
