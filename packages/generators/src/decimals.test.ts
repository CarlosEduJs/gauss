import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import {
	compareDecimals,
	decimalHasInternalZero,
	decimalNumber,
	decimalScaleForDenominator,
	decimalsEqual,
	decimalToFraction,
	formatDecimal,
	fractionToDecimal,
	isPlaceValueDecimal,
	numberToDecimal,
	pow10,
	type ScaledDecimal,
	shiftDecimal,
	subtractDecimals,
	sumDecimals,
	trimDecimal,
} from "./decimals";
import {
	formatFraction,
	fractionsEqual,
	gcd,
	isReducedFraction,
	parseFraction,
} from "./fractions";
import type { GeneratorId } from "./ids";
import type { Level } from "./levels";
import { LEVELS } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const DECIMAL_GENERATORS = [
	"GER-DEC-001",
	"GER-DEC-002",
	"GER-DEC-003",
	"GER-DEC-004",
	"GER-DEC-005",
] as const;

function exercise(
	generatorId: GeneratorId,
	level: Level,
	seed: number,
): ExerciseInstance {
	return getGenerator(generatorId).generate(level, {
		seed,
		sequenceIndex: seed % 5,
	});
}

function numberParam(instance: ExerciseInstance, key: string): number {
	const value = instance.parameters[key];
	if (typeof value !== "number") {
		throw new TypeError(`Parâmetro ${key} não é numérico`);
	}
	return value;
}

function stringParam(instance: ExerciseInstance, key: string): string {
	const value = instance.parameters[key];
	if (typeof value !== "string") {
		throw new TypeError(`Parâmetro ${key} não é textual`);
	}
	return value;
}

function numberArrayParam(instance: ExerciseInstance, key: string): number[] {
	const value = instance.parameters[key];
	if (!Array.isArray(value)) {
		throw new TypeError(`Parâmetro ${key} não é uma lista`);
	}
	return value.map((item) => Number(item));
}

function scaled(value: number): ScaledDecimal {
	const decimal = numberToDecimal(value, 4);
	if (decimal === null) {
		throw new TypeError(`Decimal inválido: ${value}`);
	}
	return decimal;
}

function answerScaled(instance: ExerciseInstance): ScaledDecimal {
	if (typeof instance.expected_answer !== "number") {
		throw new TypeError("Resposta não é decimal");
	}
	return scaled(instance.expected_answer);
}

function answerNumberArray(instance: ExerciseInstance): number[] {
	if (!Array.isArray(instance.expected_answer)) {
		throw new TypeError("Resposta não é uma lista");
	}
	return instance.expected_answer.map((item) => Number(item));
}

function assertCleanExplanation(instance: ExerciseInstance): void {
	expect(instance.explanation.length).toBeGreaterThan(0);
	expect(instance.explanation).not.toBe(instance.statement);
	expect(instance.explanation).not.toMatch(/undefined|NaN|Infinity|\{|\}/);
}

function assertDistinctDistractors(instance: ExerciseInstance): void {
	expect(instance.distractors).toHaveLength(3);
	expect(
		new Set(instance.distractors.map((item) => JSON.stringify(item))).size,
	).toBe(3);
}

function integerPartOf(decimal: ScaledDecimal): number {
	const normalized = trimDecimal(decimal);
	return Math.trunc(normalized.units / pow10(normalized.scale));
}

function fractionDigit(decimal: ScaledDecimal, index: number): number {
	const normalized = trimDecimal(decimal);
	const fractionUnits = normalized.units % pow10(normalized.scale);
	const digits = fractionUnits.toString().padStart(normalized.scale, "0");
	return Number(digits[index] ?? -1);
}

function decimalKey(decimal: ScaledDecimal): string {
	const normalized = trimDecimal(decimal);
	return `${normalized.units}:${normalized.scale}`;
}

function expectedTypes(level: Level): Set<string> {
	return level === "inicial"
		? new Set(["valor_algarismo", "decompor"])
		: new Set(["valor_algarismo", "decompor", "compor"]);
}

describe("GER-DEC-001 — valor posicional e decomposição", () => {
	test("gera números, termos e respostas coerentes", () => {
		for (const level of LEVELS) {
			const types = new Set<string>();
			for (const seed of SEEDS) {
				const instance = exercise("GER-DEC-001", level, seed);
				const type = stringParam(instance, "tipo");
				types.add(type);

				const number = scaled(numberParam(instance, "numero"));
				const digits = numberParam(instance, "casas_decimais");
				expect(number.scale).toBe(digits);
				expect(number.scale).toBeGreaterThanOrEqual(1);
				expect(number.scale).toBeLessThanOrEqual(
					numberParam(instance, "max_casas_decimais"),
				);
				expect(integerPartOf(number)).toBeLessThanOrEqual(
					numberParam(instance, "max_inteiros"),
				);
				expect(number.units % 10).not.toBe(0);
				expect(numberParam(instance, "parte_inteira")).toBe(
					integerPartOf(number),
				);

				if (type === "valor_algarismo") {
					const digit = numberParam(instance, "digito");
					const order = numberParam(instance, "ordem");
					const expected = trimDecimal({
						units: digit * pow10(number.scale - order),
						scale: number.scale,
					});
					expect(instance.answer_type).toBe("decimal");
					expect(decimalsEqual(answerScaled(instance), expected)).toBe(true);
					expect(
						decimalsEqual(
							scaled(numberParam(instance, "valor_posicional")),
							expected,
						),
					).toBe(true);
					expect(isCorrectAnswer(instance, formatDecimal(expected))).toBe(true);
					expect(instance.explanation).toContain(formatDecimal(expected));
				} else {
					const terms = numberArrayParam(instance, "termos");
					const scaledTerms = terms.map(scaled);
					expect(scaledTerms.every(isPlaceValueDecimal)).toBe(true);
					expect(decimalsEqual(sumDecimals(scaledTerms), number)).toBe(true);

					if (type === "decompor") {
						expect(instance.answer_type).toBe("term_set");
						expect(answerNumberArray(instance)).toEqual(terms);
						expect(isCorrectAnswer(instance, [...terms].reverse())).toBe(true);
						expect(isCorrectAnswer(instance, terms.map(String))).toBe(true);
						expect(isCorrectAnswer(instance, [...terms, 1])).toBe(false);
						expect(instance.explanation).toContain(formatDecimal(number));
					} else {
						expect(instance.answer_type).toBe("decimal");
						expect(decimalsEqual(answerScaled(instance), number)).toBe(true);
						expect(isCorrectAnswer(instance, formatDecimal(number))).toBe(true);
						expect(instance.explanation).toContain(formatDecimal(number));
					}
				}

				expect(instance.skill_id).toBe("rel.decimais");
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
			}
			expect(types).toEqual(expectedTypes(level));
		}
	});
});

describe("GER-DEC-002 — comparação de decimais", () => {
	test("gera quatro candidatos distintos com máximo e mínimo únicos", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-DEC-002", level, seed);
				const values = numberArrayParam(instance, "decimais").map(scaled);
				const target = stringParam(instance, "alvo");
				const criterion = stringParam(instance, "criterio");

				expect(values).toHaveLength(4);
				expect(new Set(values.map(decimalKey)).size).toBe(4);
				const sorted = [...values].sort(compareDecimals);
				const minimum = sorted[0] as ScaledDecimal;
				const maximum = sorted[3] as ScaledDecimal;
				const expected = target === "maior" ? maximum : minimum;
				const other = sorted.filter((value) => !decimalsEqual(value, expected));

				expect(instance.answer_type).toBe("decimal");
				expect(decimalsEqual(answerScaled(instance), expected)).toBe(true);
				expect(
					decimalsEqual(scaled(numberParam(instance, "resposta")), expected),
				).toBe(true);
				expect(isCorrectAnswer(instance, formatDecimal(expected))).toBe(true);
				expect(
					new Set(
						instance.distractors
							.map((item) => scaled(Number(item)))
							.map(decimalKey),
					),
				).toEqual(new Set(other.map(decimalKey)));
				expect(instance.explanation).toContain(formatDecimal(expected));

				if (criterion === "parte_inteira") {
					expect(new Set(values.map(integerPartOf)).size).toBe(4);
				}
				if (criterion === "decimos") {
					expect(new Set(values.map(integerPartOf)).size).toBe(1);
					expect(
						new Set(values.map((value) => fractionDigit(value, 0))).size,
					).toBe(4);
				}
				if (criterion === "centesimos") {
					expect(new Set(values.map(integerPartOf)).size).toBe(1);
					expect(
						new Set(values.map((value) => fractionDigit(value, 0))).size,
					).toBe(1);
					expect(
						new Set(values.map((value) => fractionDigit(value, 1))).size,
					).toBe(4);
				}
				if (criterion === "casas_diferentes") {
					expect(
						new Set(values.map((value) => value.scale)).size,
					).toBeGreaterThanOrEqual(2);
				}
				if (criterion === "zeros_internos") {
					expect(values.some(decimalHasInternalZero)).toBe(true);
				}

				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
			}
		}
	});
});

describe("GER-DEC-003 — adição e subtração de decimais", () => {
	test("calcula o resultado exato e respeita os limites", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-DEC-003", level, seed);
				const type = stringParam(instance, "tipo");
				const maxScale = numberParam(instance, "max_casas_decimais");
				const maxResult = numberParam(instance, "max_resultado");
				let result: ScaledDecimal;

				if (type === "adicao") {
					const operands = numberArrayParam(instance, "parcelas").map(scaled);
					expect(operands.length).toBeGreaterThanOrEqual(2);
					expect(operands.length).toBeLessThanOrEqual(
						numberParam(instance, "max_parcelas"),
					);
					expect(operands.every((operand) => operand.scale >= 1)).toBe(true);
					result = sumDecimals(operands);
				} else {
					const minuendo = scaled(numberParam(instance, "minuendo"));
					const subtraendo = scaled(numberParam(instance, "subtraendo"));
					expect(compareDecimals(minuendo, subtraendo)).toBeGreaterThanOrEqual(
						0,
					);
					result = subtractDecimals(minuendo, subtraendo);
				}

				expect(result.units).toBeGreaterThan(0);
				expect(result.scale).toBeLessThanOrEqual(maxScale);
				expect(result.units).toBeLessThanOrEqual(
					maxResult * pow10(result.scale),
				);
				if (result.scale > 0) {
					expect(result.units % 10).not.toBe(0);
				}
				expect(decimalsEqual(answerScaled(instance), result)).toBe(true);
				expect(
					decimalsEqual(scaled(numberParam(instance, "resultado")), result),
				).toBe(true);
				expect(isCorrectAnswer(instance, formatDecimal(result))).toBe(true);
				expect(instance.explanation).toContain(formatDecimal(result));

				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
			}
		}
	});
});

describe("GER-DEC-004 — multiplicação e divisão por potências de 10", () => {
	test("desloca a vírgula exatamente pela potência indicada", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-DEC-004", level, seed);
				const type = stringParam(instance, "tipo");
				const power = numberParam(instance, "potencia");
				const factor = numberParam(instance, "fator");
				const operand = scaled(numberParam(instance, "operando"));
				const result = scaled(numberParam(instance, "resultado"));
				const expected =
					type === "multiplicacao"
						? shiftDecimal(operand, power)
						: shiftDecimal(operand, -power);

				expect(factor).toBe(pow10(power));
				expect(power).toBeGreaterThanOrEqual(1);
				expect(operand.scale).toBeGreaterThanOrEqual(1);
				expect(operand.scale).toBeLessThanOrEqual(
					numberParam(instance, "max_casas_decimais"),
				);
				expect(decimalsEqual(result, expected)).toBe(true);
				expect(result.scale).toBeLessThanOrEqual(
					numberParam(instance, "max_casas_decimais"),
				);
				expect(result.units).toBeLessThanOrEqual(
					numberParam(instance, "max_resultado") * pow10(result.scale),
				);
				if (result.scale > 0) {
					expect(result.units % 10).not.toBe(0);
				}
				expect(decimalsEqual(answerScaled(instance), result)).toBe(true);
				expect(isCorrectAnswer(instance, formatDecimal(result))).toBe(true);
				expect(instance.explanation).toContain(formatDecimal(result));

				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
			}
		}
	});
});

describe("GER-DEC-005 — conversão entre frações e decimais", () => {
	test("mantém a equivalência exata e a forma irredutível", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-DEC-005", level, seed);
				const type = stringParam(instance, "tipo");

				if (type === "fracao_para_decimal") {
					const numerator = numberParam(instance, "numerador");
					const denominator = numberParam(instance, "denominador");
					const expected = fractionToDecimal({ numerator, denominator }, 4);
					if (expected === null) {
						throw new TypeError("Fração sem decimal finito");
					}
					expect(gcd(numerator, denominator)).toBe(1);
					expect(numerator % denominator).not.toBe(0);
					expect(decimalScaleForDenominator(denominator, 4)).not.toBeNull();
					expect(instance.answer_type).toBe("decimal");
					expect(decimalsEqual(answerScaled(instance), expected)).toBe(true);
					expect(
						decimalsEqual(scaled(numberParam(instance, "decimal")), expected),
					).toBe(true);
					expect(expected.scale).toBe(numberParam(instance, "casas_decimais"));
					expect(isCorrectAnswer(instance, formatDecimal(expected))).toBe(true);
					expect(instance.explanation).toContain(formatDecimal(expected));
				} else {
					const decimal = scaled(numberParam(instance, "decimal"));
					const fraction = parseFraction(String(instance.expected_answer));
					if (fraction === null) {
						throw new TypeError("Resposta fracionária inválida");
					}
					const expected = decimalToFraction(decimal);
					expect(instance.answer_type).toBe("fraction");
					expect(instance.parameters.forma_esperada).toBe("irredutivel");
					expect(isReducedFraction(fraction)).toBe(true);
					expect(fractionsEqual(fraction, expected)).toBe(true);
					expect(fraction.denominator).toBeLessThanOrEqual(
						numberParam(instance, "max_denominador"),
					);
					expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(
						true,
					);
					expect(
						isCorrectAnswer(
							instance,
							formatFraction({
								numerator: fraction.numerator * 2,
								denominator: fraction.denominator * 2,
							}),
						),
					).toBe(false);
					expect(instance.explanation).toContain(formatFraction(fraction));
				}

				expect(instance.skill_id).toBe("rel.decimais");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
			}
		}
	});
});

describe("decimais", () => {
	test("formata, converte e compara usando inteiros escalonados", () => {
		expect(formatDecimal({ units: 1, scale: 1 })).toBe("0,1");
		expect(formatDecimal({ units: 25, scale: 2 })).toBe("0,25");
		expect(formatDecimal({ units: 12345, scale: 3 })).toBe("12,345");
		expect(formatDecimal({ units: 350, scale: 1 })).toBe("35");
		expect(numberToDecimal(0.004)).toEqual({ units: 4, scale: 3 });
		expect(numberToDecimal(12.345)).toEqual({ units: 12345, scale: 3 });
		expect(numberToDecimal(decimalNumber({ units: 3, scale: 1 }))).toEqual({
			units: 3,
			scale: 1,
		});
		expect(decimalsEqual({ units: 5, scale: 1 }, { units: 50, scale: 2 })).toBe(
			true,
		);
		expect(
			compareDecimals({ units: 9, scale: 2 }, { units: 1, scale: 1 }),
		).toBe(-1);
		expect(decimalToFraction({ units: 75, scale: 2 })).toEqual({
			numerator: 3,
			denominator: 4,
		});
		expect(fractionToDecimal({ numerator: 7, denominator: 8 }, 4)).toEqual({
			units: 875,
			scale: 3,
		});
		expect(fractionToDecimal({ numerator: 1, denominator: 3 }, 4)).toBeNull();
		expect(decimalNumber({ units: 125, scale: 2 })).toBe(1.25);
	});
});

test("registra os cinco geradores decimais", () => {
	for (const generatorId of DECIMAL_GENERATORS) {
		const generator = getGenerator(generatorId);
		expect(generator.id).toBe(generatorId);
		expect(generator.skillId).toBe("rel.decimais");
	}
});
