import {
	compareDecimals,
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
	trimDecimal,
} from "../decimals";
import { clampDimension } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import {
	type Fraction,
	formatFraction,
	fractionIsInteger,
	gcd,
	isValidFraction,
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
import { decimalDistractors, randomDecimal } from "./decimal-shared";
import { fractionDistractors } from "./fraction-shared";
import {
	decimalToPercentage,
	formatPercentage,
	fractionToPercentage,
	HUNDRED_PERCENT,
	isValidPercentage,
	percentageDistractors,
	percentageMagnitudeScore,
	percentageToDecimal,
	percentageToFraction,
	randomIntegerPercentage,
	randomScaledPercentage,
} from "./percentage-shared";

type ConversionType =
	| "porcentagem_para_decimal"
	| "decimal_para_porcentagem"
	| "fracao_para_porcentagem"
	| "porcentagem_para_fracao";

interface Profile {
	types: readonly ConversionType[];
	percentStep: number | null;
	maxPercentScale: number;
	minDecimalScale: number;
	maxDecimalScale: number;
	maxDenominator: number;
	maxAnswerDenominator: number;
	allowHundred: boolean;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["porcentagem_para_decimal", "decimal_para_porcentagem"],
		percentStep: 10,
		maxPercentScale: 0,
		minDecimalScale: 1,
		maxDecimalScale: 1,
		maxDenominator: 100,
		maxAnswerDenominator: 100,
		allowHundred: false,
	},
	basico: {
		types: [
			"porcentagem_para_decimal",
			"decimal_para_porcentagem",
			"fracao_para_porcentagem",
			"porcentagem_para_fracao",
		],
		percentStep: 5,
		maxPercentScale: 0,
		minDecimalScale: 1,
		maxDecimalScale: 2,
		maxDenominator: 100,
		maxAnswerDenominator: 100,
		allowHundred: true,
	},
	intermediario: {
		types: [
			"porcentagem_para_decimal",
			"decimal_para_porcentagem",
			"fracao_para_porcentagem",
			"porcentagem_para_fracao",
		],
		percentStep: 1,
		maxPercentScale: 0,
		minDecimalScale: 1,
		maxDecimalScale: 2,
		maxDenominator: 100,
		maxAnswerDenominator: 100,
		allowHundred: true,
	},
	avancado: {
		types: [
			"porcentagem_para_decimal",
			"decimal_para_porcentagem",
			"fracao_para_porcentagem",
			"porcentagem_para_fracao",
		],
		percentStep: null,
		maxPercentScale: 1,
		minDecimalScale: 1,
		maxDecimalScale: 3,
		maxDenominator: 200,
		maxAnswerDenominator: 1000,
		allowHundred: true,
	},
	superior: {
		types: [
			"porcentagem_para_decimal",
			"decimal_para_porcentagem",
			"fracao_para_porcentagem",
			"porcentagem_para_fracao",
		],
		percentStep: null,
		maxPercentScale: 2,
		minDecimalScale: 1,
		maxDecimalScale: 4,
		maxDenominator: 1000,
		maxAnswerDenominator: 10000,
		allowHundred: true,
	},
};

function pickPercentage(
	rng: Rng,
	profile: Profile,
	allowHundred: boolean,
): ScaledDecimal {
	if (profile.percentStep !== null) {
		const max = allowHundred ? 100 : 100 - profile.percentStep;
		return randomIntegerPercentage(
			rng,
			profile.percentStep,
			max,
			profile.percentStep,
		);
	}
	return randomScaledPercentage(rng, profile.maxPercentScale, allowHundred);
}

function shiftedCandidate(
	decimal: ScaledDecimal,
	positions: number,
	maxScale: number,
): ScaledDecimal | null {
	const shifted = shiftDecimal(decimal, positions);
	if (shifted.units <= 0 || shifted.scale > maxScale) {
		return null;
	}
	return shifted;
}

function dimensionsFor(
	level: Level,
	type: ConversionType,
	reference: ScaledDecimal,
	denominator: number | null,
): DifficultyDimensions {
	const isFraction =
		type === "fracao_para_porcentagem" || type === "porcentagem_para_fracao";
	const needsSimplification =
		type === "porcentagem_para_fracao" ||
		(denominator !== null && denominator > 10);
	return {
		magnitude: percentageMagnitudeScore(reference),
		estrutura: clampDimension(isFraction ? 3 : 2),
		etapas: clampDimension(isFraction ? 3 : 2),
		reagrupamento: clampDimension(
			reference.scale >= 1 || needsSimplification ? 3 : 1,
		),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(isFraction ? 3 : 2),
		dependencias: clampDimension(isFraction ? 3 : 2),
	};
}

function buildPercentageToDecimal(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	const percent = pickPercentage(rng, profile, profile.allowHundred);
	const decimal = percentageToDecimal(percent);
	if (
		decimal.scale < profile.minDecimalScale ||
		decimal.scale > profile.maxDecimalScale
	) {
		return null;
	}

	const complement = trimDecimal({
		units: HUNDRED_PERCENT.units * pow10(percent.scale) - percent.units,
		scale: percent.scale,
	});
	const candidates: ScaledDecimal[] = [
		percent,
		percentageToDecimal(complement),
	];
	for (const shift of [-1, 1, 2]) {
		const shifted = shiftedCandidate(decimal, shift, 4);
		if (shifted !== null) {
			candidates.push(shifted);
		}
	}

	return makeExercise({
		generatorId: "GER-POR-001",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			tipo: "porcentagem_para_decimal",
			percentual: decimalNumber(percent),
			decimal: decimalNumber(decimal),
			casas_decimais: decimal.scale,
			casas_percentual: percent.scale,
			max_denominador: profile.maxDenominator,
			max_casas_decimais: profile.maxDecimalScale,
			max_casas_percentual: profile.maxPercentScale,
		},
		dimensions: dimensionsFor(level, "porcentagem_para_decimal", percent, null),
		statement: `Escreva ${formatPercentage(percent)} na forma decimal.`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(decimal),
		acceptedAnswers: [],
		distractors: decimalDistractors(decimal, candidates, rng),
		explanation: `A porcentagem ${formatPercentage(percent)} significa ${formatDecimal(percent)} ÷ 100. Dividindo por 100, obtemos ${formatDecimal(decimal)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:pct-dec:${formatPercentage(percent)}`,
	});
}

function buildDecimalToPercentage(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	let decimal: ScaledDecimal;
	if (profile.percentStep !== null) {
		const percent = pickPercentage(rng, profile, profile.allowHundred);
		decimal = percentageToDecimal(percent);
	} else {
		decimal = randomDecimal(
			rng,
			0,
			0,
			profile.minDecimalScale,
			Math.min(profile.maxDecimalScale, 2 + profile.maxPercentScale),
			"allow",
		);
	}
	const percent = decimalToPercentage(decimal);
	if (
		!isValidPercentage(percent, profile.maxPercentScale, profile.allowHundred)
	) {
		return null;
	}
	if (
		decimal.scale < profile.minDecimalScale ||
		decimal.scale > profile.maxDecimalScale
	) {
		return null;
	}

	const complement = trimDecimal({
		units: pow10(decimal.scale) - decimal.units,
		scale: decimal.scale,
	});
	const candidates: ScaledDecimal[] = [
		decimal,
		shiftDecimal(decimal, 1),
		shiftDecimal(decimal, 3),
		shiftDecimal(decimal, -1),
		decimalToPercentage(complement),
	];

	return makeExercise({
		generatorId: "GER-POR-001",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			tipo: "decimal_para_porcentagem",
			percentual: decimalNumber(percent),
			decimal: decimalNumber(decimal),
			casas_decimais: decimal.scale,
			casas_percentual: percent.scale,
			max_denominador: profile.maxDenominator,
			max_casas_decimais: profile.maxDecimalScale,
			max_casas_percentual: profile.maxPercentScale,
		},
		dimensions: dimensionsFor(level, "decimal_para_porcentagem", percent, null),
		statement: `Escreva o decimal ${formatDecimal(decimal)} na forma de porcentagem.`,
		answerType: "percentage",
		expectedAnswer: decimalNumber(percent),
		acceptedAnswers: [],
		distractors: percentageDistractors(
			percent,
			candidates,
			rng,
			profile.maxPercentScale,
		),
		explanation: `Para escrever ${formatDecimal(decimal)} como porcentagem, multiplicamos por 100: ${formatDecimal(decimal)} × 100 = ${formatPercentage(percent)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:dec-pct:${formatDecimal(decimal)}`,
	});
}

function buildFractionToPercentage(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	const percent = pickPercentage(rng, profile, false);
	const reduced = percentageToFraction(percent);
	if (
		!isValidFraction(reduced) ||
		fractionIsInteger(reduced) ||
		reduced.denominator > profile.maxDenominator
	) {
		return null;
	}

	const maxMultiplier = Math.min(
		5,
		Math.floor(profile.maxDenominator / reduced.denominator),
	);
	const multiplier =
		maxMultiplier >= 2 && rng.chance(0.4) ? rng.int(2, maxMultiplier) : 1;
	const fraction: Fraction = {
		numerator: reduced.numerator * multiplier,
		denominator: reduced.denominator * multiplier,
	};
	const computed = fractionToPercentage(fraction, profile.maxPercentScale);
	if (computed === null || compareDecimals(computed, percent) !== 0) {
		return null;
	}

	const powerOf10 = pow10(2 + percent.scale);
	const scaledNumerator = percent.units;
	const complement = trimDecimal({
		units: HUNDRED_PERCENT.units * pow10(percent.scale) - percent.units,
		scale: percent.scale,
	});
	const candidates: ScaledDecimal[] = [
		{ units: fraction.denominator, scale: 0 },
		{ units: fraction.numerator, scale: 0 },
		shiftDecimal(percent, 1),
		shiftDecimal(percent, -1),
		complement,
	];
	const inverted = fractionToPercentage(
		{ numerator: fraction.denominator, denominator: fraction.numerator },
		profile.maxPercentScale,
	);
	if (inverted !== null) {
		candidates.push(inverted);
	}

	return makeExercise({
		generatorId: "GER-POR-001",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			tipo: "fracao_para_porcentagem",
			percentual: decimalNumber(percent),
			numerador: fraction.numerator,
			denominador: fraction.denominator,
			fracao: formatFraction(fraction),
			casas_percentual: percent.scale,
			potencia_de_10: powerOf10,
			numerador_escalonado: scaledNumerator,
			max_denominador: profile.maxDenominator,
			max_casas_decimais: profile.maxDecimalScale,
			max_casas_percentual: profile.maxPercentScale,
		},
		dimensions: dimensionsFor(
			level,
			"fracao_para_porcentagem",
			percent,
			fraction.denominator,
		),
		statement: `Escreva a fração ${formatFraction(fraction)} na forma de porcentagem.`,
		answerType: "percentage",
		expectedAnswer: decimalNumber(percent),
		acceptedAnswers: [],
		distractors: percentageDistractors(
			percent,
			candidates,
			rng,
			profile.maxPercentScale,
		),
		explanation: `A fração ${formatFraction(fraction)} pode ser escrita com denominador ${formatNumber(powerOf10)}: ${formatNumber(scaledNumerator)}/${formatNumber(powerOf10)}. Isso corresponde a ${formatPercentage(percent)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:frac-pct:${formatFraction(fraction)}`,
	});
}

function buildPercentageToFraction(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	const percent = pickPercentage(rng, profile, false);
	const fraction = percentageToFraction(percent);
	if (
		!isValidFraction(fraction) ||
		fractionIsInteger(fraction) ||
		fraction.denominator > profile.maxAnswerDenominator
	) {
		return null;
	}

	const powerOf10 = pow10(2 + percent.scale);
	const divisor = gcd(percent.units, powerOf10);
	const candidates: Fraction[] = [
		{ numerator: percent.units, denominator: powerOf10 },
		{ numerator: percent.units, denominator: 10 },
		{ numerator: fraction.denominator, denominator: fraction.numerator },
		{
			numerator: fraction.numerator + 1,
			denominator: fraction.denominator,
		},
		{
			numerator: fraction.numerator,
			denominator: fraction.denominator + 1,
		},
	];
	if (percent.scale > 0) {
		candidates.push({
			numerator: percent.units,
			denominator: pow10(2 + percent.scale - 1),
		});
	}

	const reduced = simplifyFraction(fraction);
	return makeExercise({
		generatorId: "GER-POR-001",
		skillId: "rel.porcentagens",
		level,
		parameters: {
			tipo: "porcentagem_para_fracao",
			percentual: decimalNumber(percent),
			numerador: reduced.numerator,
			denominador: reduced.denominator,
			fracao: formatFraction(reduced),
			forma_esperada: "irredutivel",
			casas_percentual: percent.scale,
			potencia_de_10: powerOf10,
			mdc: divisor,
			max_denominador: profile.maxAnswerDenominator,
			max_casas_decimais: profile.maxDecimalScale,
			max_casas_percentual: profile.maxPercentScale,
		},
		dimensions: dimensionsFor(
			level,
			"porcentagem_para_fracao",
			percent,
			reduced.denominator,
		),
		statement: `Escreva ${formatPercentage(percent)} na forma de fração irredutível.`,
		answerType: "fraction",
		expectedAnswer: formatFraction(reduced),
		acceptedAnswers: [],
		distractors: fractionDistractors(
			reduced,
			candidates,
			"irredutivel",
			rng,
		).map(formatFraction),
		explanation: `A porcentagem ${formatPercentage(percent)} significa ${formatDecimal(percent)}/100. Escrevendo com denominador ${formatNumber(powerOf10)} e simplificando, obtemos ${formatFraction(reduced)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `por:pct-frac:${formatPercentage(percent)}`,
	});
}

function buildPercentageConversion(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	switch (type) {
		case "porcentagem_para_decimal":
			return buildPercentageToDecimal(context, profile);
		case "decimal_para_porcentagem":
			return buildDecimalToPercentage(context, profile);
		case "fracao_para_porcentagem":
			return buildFractionToPercentage(context, profile);
		case "porcentagem_para_fracao":
			return buildPercentageToFraction(context, profile);
	}
}

export const percentageConversionGenerator: Generator = {
	id: "GER-POR-001",
	skillId: "rel.porcentagens",
	name: "Representação e conversão de porcentagens",
	generate(level, options) {
		return runGeneration(
			"GER-POR-001",
			level,
			options,
			buildPercentageConversion,
		);
	},
};
