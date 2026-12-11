import {
	compareDecimals,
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
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	computePercentageOfQuantity,
	decimalKey,
	formatPercentage,
	randomIntegerPercentage,
	randomScaledPercentage,
} from "./percentage-shared";

type ComparisonTarget = "maior" | "menor";

interface Candidate {
	percent: ScaledDecimal;
	quantity: number;
	value: ScaledDecimal;
}

interface Profile {
	minQuantity: number;
	maxQuantity: number;
	quantityStep: number;
	percentStep: number | null;
	maxPercentScale: number;
	maxValue: number;
	maxValueScale: number;
	closeValues: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minQuantity: 10,
		maxQuantity: 100,
		quantityStep: 10,
		percentStep: 10,
		maxPercentScale: 0,
		maxValue: 100,
		maxValueScale: 0,
		closeValues: false,
	},
	basico: {
		minQuantity: 10,
		maxQuantity: 500,
		quantityStep: 10,
		percentStep: 5,
		maxPercentScale: 0,
		maxValue: 500,
		maxValueScale: 0,
		closeValues: false,
	},
	intermediario: {
		minQuantity: 10,
		maxQuantity: 1000,
		quantityStep: 1,
		percentStep: 1,
		maxPercentScale: 0,
		maxValue: 1000,
		maxValueScale: 1,
		closeValues: false,
	},
	avancado: {
		minQuantity: 10,
		maxQuantity: 10000,
		quantityStep: 1,
		percentStep: null,
		maxPercentScale: 1,
		maxValue: 10000,
		maxValueScale: 3,
		closeValues: false,
	},
	superior: {
		minQuantity: 10,
		maxQuantity: 100000,
		quantityStep: 1,
		percentStep: null,
		maxPercentScale: 2,
		maxValue: 100000,
		maxValueScale: 4,
		closeValues: true,
	},
};

function pickPercentage(rng: Rng, profile: Profile): ScaledDecimal {
	if (profile.percentStep !== null) {
		return randomIntegerPercentage(
			rng,
			profile.percentStep,
			100,
			profile.percentStep,
		);
	}
	return randomScaledPercentage(rng, profile.maxPercentScale, true);
}

function pickQuantity(
	rng: Rng,
	profile: Profile,
	percent: ScaledDecimal,
	targetValue: number | null,
): number {
	if (targetValue !== null) {
		const approx = Math.round(
			(targetValue * pow10(2 + percent.scale)) / percent.units,
		);
		const spread = Math.max(5, Math.round(approx * 0.12));
		const low = Math.max(profile.minQuantity, approx - spread);
		const high = Math.min(profile.maxQuantity, approx + spread);
		if (low <= high) {
			return rng.int(low, high);
		}
	}
	const minStep = Math.ceil(profile.minQuantity / profile.quantityStep);
	const maxStep = Math.floor(profile.maxQuantity / profile.quantityStep);
	return rng.int(minStep, maxStep) * profile.quantityStep;
}

function buildCandidates(rng: Rng, profile: Profile): Candidate[] | null {
	const targetValue = profile.closeValues
		? rng.int(200, Math.min(5000, Math.floor(profile.maxValue * 0.5)))
		: null;
	const candidates: Candidate[] = [];
	const seenPercents = new Set<string>();
	const seenValues = new Set<string>();

	for (let attempt = 0; attempt < 80 && candidates.length < 4; attempt++) {
		const percent = pickPercentage(rng, profile);
		const pKey = decimalKey(percent);
		if (seenPercents.has(pKey)) {
			continue;
		}
		const quantity = pickQuantity(rng, profile, percent, targetValue);
		const value = computePercentageOfQuantity(
			percent,
			quantity,
			profile.maxValueScale,
		);
		if (value === null || decimalNumber(value) > profile.maxValue) {
			continue;
		}
		const vKey = decimalKey(value);
		if (seenValues.has(vKey)) {
			continue;
		}
		seenPercents.add(pKey);
		seenValues.add(vKey);
		candidates.push({ percent, quantity, value });
	}

	return candidates.length === 4 ? candidates : null;
}

function dimensionsFor(
	level: Level,
	candidates: readonly Candidate[],
	closeValues: boolean,
): DifficultyDimensions {
	const maxMagnitude = Math.max(
		...candidates.map((item) =>
			Math.max(item.quantity, trimDecimal(item.value).units),
		),
	);
	const hasDecimal = candidates.some(
		(item) => item.percent.scale > 0 || item.value.scale > 0,
	);
	return {
		magnitude: magnitudeScore(maxMagnitude),
		estrutura: clampDimension(closeValues ? 5 : 4),
		etapas: 4,
		reagrupamento: clampDimension(hasDecimal ? 3 : 2),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(closeValues ? 5 : 4),
		dependencias: clampDimension(hasDecimal ? 4 : 3),
	};
}

function buildPercentageComparison(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const candidates = buildCandidates(rng, profile);
	if (candidates === null) {
		return null;
	}

	const sorted = [...candidates].sort((left, right) =>
		compareDecimals(left.value, right.value),
	);
	const minimum = sorted[0];
	const maximum = sorted[sorted.length - 1];
	if (
		minimum === undefined ||
		maximum === undefined ||
		compareDecimals(minimum.value, maximum.value) === 0
	) {
		return null;
	}

	const target: ComparisonTarget = rng.chance(0.5) ? "maior" : "menor";
	const winner = target === "maior" ? maximum : minimum;
	const displayed = rng.shuffle(candidates);
	const distractors = displayed
		.filter(
			(candidate) =>
				decimalKey(candidate.percent) !== decimalKey(winner.percent),
		)
		.map((candidate) => decimalNumber(candidate.percent));

	if (distractors.length !== 3) {
		return null;
	}

	const itemsText = displayed
		.map(
			(candidate) =>
				`${formatPercentage(candidate.percent)} de ${formatNumber(candidate.quantity)}`,
		)
		.join(", ");

	const calcText = displayed
		.map(
			(candidate) =>
				`${formatPercentage(candidate.percent)} de ${formatNumber(candidate.quantity)} = ${formatDecimal(candidate.value)}`,
		)
		.join(", ");

	return makeExercise({
		generatorId: "GER-POR-004",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			alvo: target,
			candidatos: displayed.map((candidate) => ({
				percentual: decimalNumber(candidate.percent),
				quantidade: candidate.quantity,
				valor: decimalNumber(candidate.value),
			})),
			resposta: decimalNumber(winner.percent),
			valor_resposta: decimalNumber(winner.value),
			max_quantidade: profile.maxQuantity,
			max_valor: profile.maxValue,
			max_casas_decimais: profile.maxValueScale,
		},
		dimensions: dimensionsFor(level, displayed, profile.closeValues),
		statement: `Qual é o ${target} valor: ${itemsText}?`,
		answerType: "percentage",
		expectedAnswer: decimalNumber(winner.percent),
		acceptedAnswers: [],
		distractors,
		explanation: `Calcule cada porcentagem: ${calcText}. O maior valor é ${formatDecimal(maximum.value)} e o menor é ${formatDecimal(minimum.value)}. Como o alvo é ${target}, a resposta é ${formatPercentage(winner.percent)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:comparacao:${target}:${sorted.map((item) => `${formatPercentage(item.percent)}:${item.quantity}`).join("|")}`,
	});
}

export const percentageComparisonGenerator: Generator = {
	id: "GER-POR-004",
	skillId: "rel.porcentagens",
	name: "Comparação de porcentagens",
	generate(level, options) {
		return runGeneration(
			"GER-POR-004",
			level,
			options,
			buildPercentageComparison,
		);
	},
};
