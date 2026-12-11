import {
	compareDecimals,
	decimalHasInternalZero,
	decimalNumber,
	formatDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
	sumDecimals,
	trimDecimal,
} from "../decimals";
import { clampDimension, magnitudeScore } from "../difficulty";
import type { GenerationContext } from "../engine";
import { makeExercise, runGeneration } from "../engine";
import { LEVEL_INDEX, type Level } from "../levels";
import type { Rng } from "../rng";
import type {
	DifficultyDimensions,
	ExerciseInstance,
	Generator,
} from "../types";
import {
	type DecimalZeroMode,
	decimalDistractors,
	formatDecimalTerms,
	randomDecimal,
} from "./decimal-shared";

type PlaceValueType = "valor_algarismo" | "decompor" | "compor";
type Position = "decimos" | "centesimos" | "milesimos" | "decimos_milesimos";

const POSITION_NAMES: Record<number, Position> = {
	1: "decimos",
	2: "centesimos",
	3: "milesimos",
	4: "decimos_milesimos",
};

const POSITION_LABELS: Record<Position, string> = {
	decimos: "décimos",
	centesimos: "centésimos",
	milesimos: "milésimos",
	decimos_milesimos: "décimos de milésimos",
};

const POSITION_UNIT_LABELS: Record<Position, string> = {
	decimos: "décimo",
	centesimos: "centésimo",
	milesimos: "milésimo",
	decimos_milesimos: "décimo de milésimo",
};

interface Profile {
	minInteger: number;
	maxInteger: number;
	minScale: number;
	maxScale: number;
	zeroMode: DecimalZeroMode;
	types: readonly PlaceValueType[];
}

const PROFILES: Record<Level, Profile> = {
	inicial: {
		minInteger: 1,
		maxInteger: 9,
		minScale: 1,
		maxScale: 1,
		zeroMode: "none",
		types: ["valor_algarismo", "decompor"],
	},
	basico: {
		minInteger: 1,
		maxInteger: 99,
		minScale: 1,
		maxScale: 2,
		zeroMode: "allow",
		types: ["valor_algarismo", "decompor", "compor"],
	},
	intermediario: {
		minInteger: 1,
		maxInteger: 999,
		minScale: 2,
		maxScale: 3,
		zeroMode: "internal",
		types: ["valor_algarismo", "decompor", "compor"],
	},
	avancado: {
		minInteger: 0,
		maxInteger: 9999,
		minScale: 2,
		maxScale: 3,
		zeroMode: "internal",
		types: ["valor_algarismo", "decompor", "compor"],
	},
	superior: {
		minInteger: 0,
		maxInteger: 99999,
		minScale: 3,
		maxScale: 4,
		zeroMode: "many_internal",
		types: ["valor_algarismo", "decompor", "compor"],
	},
};

function fractionDigits(decimal: ScaledDecimal): number[] {
	const normalized = trimDecimal(decimal);
	const fractionUnits = normalized.units % pow10(normalized.scale);
	return fractionUnits
		.toString()
		.padStart(normalized.scale, "0")
		.split("")
		.map(Number);
}

function integerPart(decimal: ScaledDecimal): number {
	const normalized = trimDecimal(decimal);
	return Math.trunc(normalized.units / pow10(normalized.scale));
}

function placeValueTerms(decimal: ScaledDecimal): ScaledDecimal[] {
	const normalized = trimDecimal(decimal);
	const terms: ScaledDecimal[] = [];
	const integer = integerPart(normalized);
	const integerDigits = integer.toString();
	for (let index = 0; index < integerDigits.length; index++) {
		const digit = Number(integerDigits[index]);
		if (digit !== 0) {
			terms.push({
				units: digit * pow10(integerDigits.length - index - 1),
				scale: 0,
			});
		}
	}
	const digits = fractionDigits(normalized);
	for (let index = 0; index < digits.length; index++) {
		const digit = digits[index] as number;
		if (digit !== 0) {
			terms.push(
				trimDecimal({
					units: digit * pow10(digits.length - index - 1),
					scale: digits.length,
				}),
			);
		}
	}
	return terms;
}

function termListKey(terms: readonly ScaledDecimal[]): string {
	return [...terms]
		.sort(compareDecimals)
		.map((term) => {
			const normalized = trimDecimal(term);
			return `${normalized.units}:${normalized.scale}`;
		})
		.join("|");
}

function shiftedTerm(
	term: ScaledDecimal,
	positions: number,
): ScaledDecimal | null {
	const shifted = shiftDecimal(term, positions);
	if (shifted.units <= 0 || shifted.scale > 4) {
		return null;
	}
	return shifted;
}

function termDistractors(
	expected: readonly ScaledDecimal[],
	rng: Rng,
): number[][] {
	const result: ScaledDecimal[][] = [];
	const seen = new Set([termListKey(expected)]);

	const add = (terms: readonly ScaledDecimal[]) => {
		if (terms.length === 0) {
			return;
		}
		const key = termListKey(terms);
		if (seen.has(key)) {
			return;
		}
		seen.add(key);
		result.push([...terms]);
	};

	for (const index of rng.shuffle(expected.map((_, position) => position))) {
		const term = expected[index] as ScaledDecimal;
		for (const positions of rng.shuffle([1, -1])) {
			const shifted = shiftedTerm(term, positions);
			if (shifted !== null) {
				const candidate = [...expected];
				candidate[index] = shifted;
				add(candidate);
			}
		}
		const zeroed = [...expected];
		zeroed[index] = { units: 0, scale: 0 };
		add(zeroed);
		if (expected.length > 1) {
			add(expected.filter((_, position) => position !== index));
		}
		add([...expected, { units: 1, scale: 0 }]);
		if (result.length >= 3) {
			break;
		}
	}

	for (let value = 1; result.length < 3; value++) {
		add([...expected, { units: value, scale: 0 }]);
	}

	return result.slice(0, 3).map((terms) => terms.map(decimalNumber));
}

function dimensionsFor(
	level: Level,
	type: PlaceValueType,
	decimal: ScaledDecimal,
	termCount: number,
): DifficultyDimensions {
	const internalZero = decimalHasInternalZero(decimal);
	const integerZero = integerPart(decimal) === 0;
	return {
		magnitude: magnitudeScore(trimDecimal(decimal).units),
		estrutura: clampDimension(
			1 +
				(internalZero ? 1 : 0) +
				(integerZero ? 1 : 0) +
				(type === "valor_algarismo" ? 0 : 1),
		),
		etapas: clampDimension(type === "valor_algarismo" ? 2 : termCount),
		reagrupamento: clampDimension(internalZero ? 2 : 1),
		familiaridade: LEVEL_INDEX[level],
		flexibilidade: clampDimension(type === "valor_algarismo" ? 2 : 3),
		dependencias: clampDimension(type === "valor_algarismo" ? 2 : 3),
	};
}

function buildPlaceValue(context: GenerationContext): ExerciseInstance | null {
	const { rng, level } = context;
	const profile = PROFILES[level];
	const type = rng.pick(profile.types);
	const decimal = randomDecimal(
		rng,
		profile.minInteger,
		profile.maxInteger,
		profile.minScale,
		profile.maxScale,
		profile.zeroMode,
	);
	const normalized = trimDecimal(decimal);
	const digits = fractionDigits(normalized);
	const integer = integerPart(normalized);
	const terms = placeValueTerms(normalized);

	if (type === "valor_algarismo") {
		const candidates = digits
			.map((digit, index) => ({ digit, index }))
			.filter((candidate) => candidate.digit !== 0);
		if (candidates.length === 0) {
			return null;
		}
		const chosen = rng.pick(candidates);
		const order = chosen.index + 1;
		const position = POSITION_NAMES[order];
		if (position === undefined) {
			return null;
		}
		const value = trimDecimal({
			units: chosen.digit * pow10(digits.length - order),
			scale: digits.length,
		});
		const placeValue = { units: 1, scale: order };
		const candidatesForDistractors: ScaledDecimal[] = [
			shiftDecimal(value, 1),
			{ units: chosen.digit, scale: 0 },
			{ units: integer, scale: 0 },
			trimDecimal({
				units: value.units + pow10(digits.length - order),
				scale: digits.length,
			}),
		];
		const shiftedDown = shiftedTerm(value, -1);
		if (shiftedDown !== null) {
			candidatesForDistractors.push(shiftedDown);
		}
		const shiftedUp = shiftedTerm(value, 1);
		if (shiftedUp !== null) {
			candidatesForDistractors.push(shiftedUp);
		}

		return makeExercise({
			generatorId: "GER-DEC-001",
			skillId: "rel.decimais",
			level,
			parameters: {
				tipo: type,
				numero: decimalNumber(normalized),
				parte_inteira: integer,
				digitos_decimais: digits,
				casas_decimais: normalized.scale,
				digito: chosen.digit,
				posicao: position,
				ordem: order,
				valor_posicional: decimalNumber(value),
				max_inteiros: profile.maxInteger,
				max_casas_decimais: profile.maxScale,
			},
			dimensions: dimensionsFor(level, type, normalized, terms.length),
			statement: `Qual é o valor posicional do algarismo ${chosen.digit} no número ${formatDecimal(normalized)}?`,
			answerType: "decimal",
			expectedAnswer: decimalNumber(value),
			distractors: decimalDistractors(value, candidatesForDistractors, rng),
			explanation: `No número ${formatDecimal(normalized)}, o algarismo ${chosen.digit} ocupa a casa dos ${POSITION_LABELS[position]}. Cada ${POSITION_UNIT_LABELS[position]} vale ${formatDecimal(placeValue)}. Logo, ${chosen.digit} × ${formatDecimal(placeValue)} = ${formatDecimal(value)}.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `decimal:valor:${formatDecimal(normalized)}:${chosen.index}`,
		});
	}

	if (terms.length === 0) {
		return null;
	}
	const expectedTerms = terms.map(decimalNumber);

	if (type === "decompor") {
		return makeExercise({
			generatorId: "GER-DEC-001",
			skillId: "rel.decimais",
			level,
			parameters: {
				tipo: type,
				numero: decimalNumber(normalized),
				parte_inteira: integer,
				digitos_decimais: digits,
				casas_decimais: normalized.scale,
				termos: expectedTerms,
				max_inteiros: profile.maxInteger,
				max_casas_decimais: profile.maxScale,
			},
			dimensions: dimensionsFor(level, type, normalized, terms.length),
			statement: `Decomponha o número ${formatDecimal(normalized)} em parcelas posicionais.`,
			answerType: "term_set",
			expectedAnswer: expectedTerms,
			distractors: termDistractors(terms, rng),
			explanation: `Separe o número por posição: ${formatDecimal(normalized)} = ${formatDecimalTerms(terms)}. Os termos mostram o valor de cada algarismo conforme sua posição.`,
			seed: context.seed,
			sequenceIndex: context.sequenceIndex,
			structureKey: `decimal:decompor:${formatDecimal(normalized)}`,
		});
	}

	const displayed = rng.shuffle(terms);
	const total = sumDecimals(terms);
	const variantSums: ScaledDecimal[] = [];
	for (const index of rng.shuffle(terms.map((_, position) => position))) {
		const term = terms[index] as ScaledDecimal;
		for (const positions of [1, -1]) {
			const shifted = shiftedTerm(term, positions);
			if (shifted !== null) {
				const variant = [...terms];
				variant[index] = shifted;
				variantSums.push(sumDecimals(variant));
			}
		}
		variantSums.push(
			sumDecimals(terms.filter((_, position) => position !== index)),
		);
		variantSums.push(
			sumDecimals(
				terms.map((item, position) =>
					position === index ? { units: 0, scale: 0 } : item,
				),
			),
		);
	}

	return makeExercise({
		generatorId: "GER-DEC-001",
		skillId: "rel.decimais",
		level,
		parameters: {
			tipo: type,
			numero: decimalNumber(normalized),
			parte_inteira: integer,
			digitos_decimais: digits,
			casas_decimais: normalized.scale,
			termos: displayed.map(decimalNumber),
			max_inteiros: profile.maxInteger,
			max_casas_decimais: profile.maxScale,
		},
		dimensions: dimensionsFor(level, type, normalized, terms.length),
		statement: `Qual é o número formado pelas partes ${formatDecimalTerms(displayed)}?`,
		answerType: "decimal",
		expectedAnswer: decimalNumber(total),
		distractors: decimalDistractors(total, variantSums, rng),
		explanation: `Alinhe as partes pela vírgula e some: ${formatDecimalTerms(displayed)} = ${formatDecimal(total)}. Zeros intermediários precisam ser mantidos para não deslocar as casas.`,
		seed: context.seed,
		sequenceIndex: context.sequenceIndex,
		structureKey: `decimal:compor:${termListKey(terms)}`,
	});
}

export const decimalPlaceValueGenerator: Generator = {
	id: "GER-DEC-001",
	skillId: "rel.decimais",
	name: "Valor posicional e decomposição",
	generate(level, options) {
		return runGeneration("GER-DEC-001", level, options, buildPlaceValue);
	},
};
