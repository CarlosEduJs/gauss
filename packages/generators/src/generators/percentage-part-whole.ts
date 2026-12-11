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
	percentageDistractors,
	percentageToDecimal,
	randomIntegerPercentage,
	randomScaledPercentage,
} from "./percentage-shared";

type PartWholeType = "porcentagem" | "todo";

interface Profile {
	types: readonly PartWholeType[];
	minWhole: number;
	maxWhole: number;
	wholeStep: number;
	percentStep: number | null;
	maxPercentScale: number;
	maxPartScale: number;
	maxResult: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["porcentagem"],
		minWhole: 100,
		maxWhole: 1000,
		wholeStep: 100,
		percentStep: 10,
		maxPercentScale: 0,
		maxPartScale: 0,
		maxResult: 1000,
	},
	basico: {
		types: ["porcentagem", "todo"],
		minWhole: 50,
		maxWhole: 1000,
		wholeStep: 50,
		percentStep: 5,
		maxPercentScale: 0,
		maxPartScale: 0,
		maxResult: 1000,
	},
	intermediario: {
		types: ["porcentagem", "todo"],
		minWhole: 2,
		maxWhole: 1000,
		wholeStep: 1,
		percentStep: 1,
		maxPercentScale: 0,
		maxPartScale: 2,
		maxResult: 1000,
	},
	avancado: {
		types: ["porcentagem", "todo"],
		minWhole: 2,
		maxWhole: 10000,
		wholeStep: 1,
		percentStep: null,
		maxPercentScale: 1,
		maxPartScale: 3,
		maxResult: 10000,
	},
	superior: {
		types: ["porcentagem", "todo"],
		minWhole: 2,
		maxWhole: 100000,
		wholeStep: 1,
		percentStep: null,
		maxPercentScale: 2,
		maxPartScale: 4,
		maxResult: 100000,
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

function pickWhole(rng: Rng, profile: Profile): number {
	const minStep = Math.ceil(profile.minWhole / profile.wholeStep);
	const maxStep = Math.floor(profile.maxWhole / profile.wholeStep);
	return rng.int(minStep, maxStep) * profile.wholeStep;
}

function dimensionsFor(
	level: Level,
	type: PartWholeType,
	part: ScaledDecimal,
	whole: number,
	percent: ScaledDecimal,
): DifficultyDimensions {
	const isWhole = type === "todo";
	const hasDecimal = part.scale > 0 || percent.scale > 0;
	return {
		magnitude: magnitudeScore(
			Math.max(whole, trimDecimal(part).units, trimDecimal(percent).units),
		),
		estrutura: clampDimension(isWhole ? 4 : 3),
		etapas: clampDimension(isWhole ? 4 : 3),
		reagrupamento: clampDimension(hasDecimal ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(isWhole ? 4 : 3),
		dependencias: clampDimension(hasDecimal ? 4 : 3),
	};
}

function buildPartWhole(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const percent = pickPercentage(rng, profile);
	const whole = pickWhole(rng, profile);
	const part = computePercentageOfQuantity(
		percent,
		whole,
		profile.maxPartScale,
	);
	if (part === null) {
		return null;
	}
	const partNumber = decimalNumber(part);
	if (partNumber <= 0 || partNumber >= whole) {
		return null;
	}

	if (type === "porcentagem") {
		const ratio = percentageToDecimal(percent);
		const complement = trimDecimal({
			units: HUNDRED_PERCENT.units * pow10(percent.scale) - percent.units,
			scale: percent.scale,
		});
		const candidates: ScaledDecimal[] = [
			ratio,
			shiftDecimal(percent, 1),
			shiftDecimal(percent, -1),
			complement,
			{ units: Math.max(1, Math.round(whole - partNumber)), scale: 0 },
		];
		const percentNum = decimalNumber(percent);
		if (percentNum > 0) {
			const inverted = Math.round((whole / partNumber) * 100);
			if (Number.isFinite(inverted) && inverted <= 100) {
				candidates.push({ units: inverted, scale: 0 });
			}
		}

		return makeExercise({
			generatorId: "GER-POR-003",
			skillId: "rel.porcentagens",
			level,
			parameters: {
				tipo: "porcentagem",
				parte: partNumber,
				todo: whole,
				percentual: percentNum,
				resultado: percentNum,
				casas_decimais: part.scale,
				max_todo: profile.maxWhole,
				max_resultado: profile.maxResult,
				max_casas_decimais: profile.maxPartScale,
			},
			dimensions: dimensionsFor(level, type, part, whole, percent),
			statement: `${formatDecimal(part)} é quantos por cento de ${formatNumber(whole)}?`,
			answerType: "percentage",
			expectedAnswer: percentNum,
			acceptedAnswers: [],
			distractors: percentageDistractors(
				percent,
				candidates,
				rng,
				profile.maxPercentScale,
			),
			explanation: `A porcentagem é a razão entre a parte e o todo: ${formatDecimal(part)} ÷ ${formatNumber(whole)} = ${formatDecimal(ratio)}. Multiplicando por 100, obtemos ${formatPercentage(percent)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `por:parte-todo:pct:${formatDecimal(part)}:${whole}`,
		});
	}

	if (whole > profile.maxResult) {
		return null;
	}

	const wholeDecimal: ScaledDecimal = { units: whole, scale: 0 };
	const candidates: ScaledDecimal[] = [
		part,
		shiftDecimal(wholeDecimal, 1),
		shiftDecimal(wholeDecimal, -1),
		shiftDecimal(part, 2),
		{ units: Math.max(1, Math.round(whole - partNumber)), scale: 0 },
	];

	return makeExercise({
		generatorId: "GER-POR-003",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			tipo: "todo",
			parte: partNumber,
			todo: whole,
			percentual: decimalNumber(percent),
			resultado: whole,
			casas_decimais: part.scale,
			max_todo: profile.maxWhole,
			max_resultado: profile.maxResult,
			max_casas_decimais: profile.maxPartScale,
		},
		dimensions: dimensionsFor(level, type, part, whole, percent),
		statement: `${formatDecimal(part)} corresponde a ${formatPercentage(percent)} de qual número?`,
		answerType: "decimal",
		expectedAnswer: whole,
		acceptedAnswers: [],
		distractors: decimalDistractors(wholeDecimal, candidates, rng),
		explanation: `Sabemos que ${formatDecimal(part)} corresponde a ${formatPercentage(percent)} do todo. Então ${formatDecimal(part)} ÷ ${formatPercentage(percent)} = ${formatDecimal(part)} × 100 ÷ ${formatDecimal(percent)} = ${formatNumber(whole)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:parte-todo:todo:${formatDecimal(part)}:${formatPercentage(percent)}`,
	});
}

export const percentagePartWholeGenerator: Generator = {
	id: "GER-POR-003",
	skillId: "rel.porcentagens",
	name: "Parte, todo e porcentagem",
	generate(level, options) {
		return runGeneration("GER-POR-003", level, options, buildPartWhole);
	},
};
