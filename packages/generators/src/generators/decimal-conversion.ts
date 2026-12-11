import {
	decimalNumber,
	decimalScaleForDenominator,
	decimalToFraction,
	formatDecimal,
	fractionToDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
} from "../decimals";
import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import {
	type Fraction,
	formatFraction,
	fractionIsInteger,
	gcd,
	isValidFraction,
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

type ConversionType = "fracao_para_decimal" | "decimal_para_fracao";

interface Profile {
	types: readonly ConversionType[];
	denominators: readonly number[] | null;
	minScale: number;
	maxScale: number;
	minInteger: number;
	maxInteger: number;
	maxDenominator: number;
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		types: ["fracao_para_decimal"],
		denominators: [10, 100],
		minScale: 1,
		maxScale: 2,
		minInteger: 0,
		maxInteger: 9,
		maxDenominator: 100,
	},
	basico: {
		types: ["fracao_para_decimal"],
		denominators: [10, 100, 1000],
		minScale: 1,
		maxScale: 3,
		minInteger: 0,
		maxInteger: 99,
		maxDenominator: 1000,
	},
	intermediario: {
		types: ["fracao_para_decimal", "decimal_para_fracao"],
		denominators: [2, 4, 5, 8, 10, 20, 25, 50, 100],
		minScale: 2,
		maxScale: 3,
		minInteger: 0,
		maxInteger: 999,
		maxDenominator: 100,
	},
	avancado: {
		types: ["fracao_para_decimal", "decimal_para_fracao"],
		denominators: null,
		minScale: 3,
		maxScale: 4,
		minInteger: 0,
		maxInteger: 9999,
		maxDenominator: 1000,
	},
	superior: {
		types: ["fracao_para_decimal", "decimal_para_fracao"],
		denominators: null,
		minScale: 3,
		maxScale: 4,
		minInteger: 0,
		maxInteger: 99999,
		maxDenominator: 1000,
	},
};

function availableDenominators(profile: Profile): number[] {
	if (profile.denominators !== null) {
		return profile.denominators.filter((denominator) => {
			const scale = decimalScaleForDenominator(denominator, profile.maxScale);
			return (
				scale !== null && scale >= profile.minScale && scale <= profile.maxScale
			);
		});
	}
	const result: number[] = [];
	for (
		let denominator = 2;
		denominator <= profile.maxDenominator;
		denominator++
	) {
		const scale = decimalScaleForDenominator(denominator, profile.maxScale);
		if (
			scale !== null &&
			scale >= profile.minScale &&
			scale <= profile.maxScale
		) {
			result.push(denominator);
		}
	}
	return result;
}

function chooseFraction(
	rng: Rng,
	profile: Profile,
	denominators: readonly number[],
): Fraction | null {
	if (denominators.length === 0) {
		return null;
	}
	const denominator = rng.pick(denominators);
	const maxNumerator = profile.maxInteger * denominator + denominator - 1;
	if (maxNumerator < 1) {
		return null;
	}
	for (let attempt = 0; attempt < 100; attempt++) {
		const numerator = rng.int(1, maxNumerator);
		const fraction = { numerator, denominator };
		if (
			isValidFraction(fraction) &&
			gcd(numerator, denominator) === 1 &&
			!fractionIsInteger(fraction)
		) {
			return fraction;
		}
	}
	return null;
}

function shiftedCandidate(
	decimal: ScaledDecimal,
	positions: number,
): ScaledDecimal | null {
	const shifted = shiftDecimal(decimal, positions);
	if (shifted.units <= 0 || shifted.scale > 4) {
		return null;
	}
	return shifted;
}

function dimensionsFor(
	level: Level,
	type: ConversionType,
	value: number,
	scale: number,
): DifficultyDimensions {
	return {
		magnitude: magnitudeScore(value),
		estrutura: clampDimension(type === "fracao_para_decimal" ? 2 : 3),
		etapas: clampDimension(type === "fracao_para_decimal" ? 2 : 3),
		reagrupamento: clampDimension(scale >= 3 ? 2 : 1),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(type === "fracao_para_decimal" ? 2 : 3),
		dependencias: clampDimension(type === "fracao_para_decimal" ? 3 : 2),
	};
}

function buildFractionToDecimal(
	context: GenerationContext,
	profile: Profile,
	denominators: readonly number[],
): ExerciseInstance | null {
	const { rng, level } = context;
	const fraction = chooseFraction(rng, profile, denominators);
	if (fraction === null) {
		return null;
	}
	const decimal = fractionToDecimal(fraction, profile.maxScale);
	if (
		decimal === null ||
		decimal.scale < profile.minScale ||
		decimal.scale > profile.maxScale
	) {
		return null;
	}
	const factor = pow10(decimal.scale);
	const scaledNumerator = decimal.units;

	const shiftedUp = shiftedCandidate(decimal, 1);
	const shiftedDown = shiftedCandidate(decimal, -1);
	const candidates: ScaledDecimal[] = [
		{ units: fraction.numerator, scale: decimal.scale },
		{ units: fraction.denominator, scale: decimal.scale },
	];
	if (shiftedUp !== null) {
		candidates.push(shiftedUp);
	}
	if (shiftedDown !== null) {
		candidates.push(shiftedDown);
	}

	return makeExercise({
		generatorId: "GER-DEC-005",
		skillId: "rel.decimais",
		level,
		parameters: {
			tipo: "fracao_para_decimal",
			numerador: fraction.numerator,
			denominador: fraction.denominator,
			decimal: decimalNumber(decimal),
			casas_decimais: decimal.scale,
			potencia_de_10: factor,
			numerador_escalonado: scaledNumerator,
			max_denominador: profile.maxDenominator,
			max_casas_decimais: profile.maxScale,
		},
		dimensions: dimensionsFor(
			level,
			"fracao_para_decimal",
			Math.max(fraction.numerator, fraction.denominator),
			decimal.scale,
		),
		statement: `Escreva a fração ${formatFraction(fraction)} na forma decimal.`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(decimal),
		acceptedAnswers: [],
		distractors: decimalDistractors(decimal, candidates, rng),
		explanation: `A fração ${formatFraction(fraction)} pode ser escrita com denominador ${formatNumber(factor)}: ${formatNumber(scaledNumerator)}/${formatNumber(factor)}. Isso corresponde a ${formatDecimal(decimal)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:fracao-decimal:${formatFraction(fraction)}`,
	});
}

function buildDecimalToFraction(
	context: GenerationContext,
	profile: Profile,
): ExerciseInstance | null {
	const { rng, level } = context;
	const decimal = randomDecimal(
		rng,
		profile.minInteger,
		profile.maxInteger,
		profile.minScale,
		profile.maxScale,
		"allow",
	);
	const fraction = decimalToFraction(decimal);
	if (
		!isValidFraction(fraction) ||
		fractionIsInteger(fraction) ||
		fraction.denominator > profile.maxDenominator
	) {
		return null;
	}
	const divisor = gcd(decimal.units, pow10(decimal.scale));
	const denominatorPower = pow10(decimal.scale);
	const candidates: Fraction[] = [
		{ numerator: decimal.units, denominator: denominatorPower },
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
	if (decimal.scale > 1) {
		candidates.push({
			numerator: decimal.units,
			denominator: pow10(decimal.scale - 1),
		});
	}

	return makeExercise({
		generatorId: "GER-DEC-005",
		skillId: "rel.decimais",
		level,
		parameters: {
			tipo: "decimal_para_fracao",
			decimal: decimalNumber(decimal),
			casas_decimais: decimal.scale,
			numerador: fraction.numerator,
			denominador: fraction.denominator,
			fracao: formatFraction(fraction),
			forma_esperada: "irredutivel",
			max_denominador: profile.maxDenominator,
			max_casas_decimais: profile.maxScale,
			mdc: divisor,
			potencia_de_10: denominatorPower,
			numerador_escalonado: decimal.units,
		},
		dimensions: dimensionsFor(
			level,
			"decimal_para_fracao",
			Math.max(decimal.units, fraction.denominator),
			decimal.scale,
		),
		statement: `Escreva o decimal ${formatDecimal(decimal)} na forma de fração irredutível.`,
		answerType: "fraction",
		expectedAnswer: formatFraction(fraction),
		acceptedAnswers: [],
		distractors: fractionDistractors(
			fraction,
			candidates,
			"irredutivel",
			rng,
		).map(formatFraction),
		explanation: `O decimal ${formatDecimal(decimal)} tem ${formatNumber(decimal.scale)} ${decimal.scale === 1 ? "casa" : "casas"}, então pode ser escrito como ${formatNumber(decimal.units)}/${formatNumber(denominatorPower)}. Dividindo numerador e denominador por ${formatNumber(divisor)}, obtemos ${formatFraction(fraction)}.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:decimal-fracao:${formatDecimal(decimal)}:${formatFraction(fraction)}`,
	});
}

function buildDecimalConversion(
	context: GenerationContext,
): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const denominators = availableDenominators(profile);
	if (type === "fracao_para_decimal") {
		return buildFractionToDecimal(context, profile, denominators);
	}
	return buildDecimalToFraction(context, profile);
}

export const decimalConversionGenerator: Generator = {
	id: "GER-DEC-005",
	skillId: "rel.decimais",
	name: "Conversão entre frações e decimais",
	generate(level, options) {
		return runGeneration("GER-DEC-005", level, options, buildDecimalConversion);
	},
};
