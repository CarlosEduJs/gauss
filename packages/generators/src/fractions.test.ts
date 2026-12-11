import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import {
	compareFractions,
	type Fraction,
	formatFraction,
	fractionsEqual,
	gcd,
	isReducedFraction,
	parseFraction,
	simplifyFraction,
} from "./fractions";
import type { GeneratorId } from "./ids";
import type { Level } from "./levels";
import { LEVELS } from "./levels";
import { formatNumber } from "./numbers";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 60 }, (_, index) => index + 1);
const FRACTION_GENERATORS = [
	"GER-FRA-001",
	"GER-FRA-002",
	"GER-FRA-003",
] as const;

const DENOMINATOR_RANGES: Record<Level, readonly [number, number]> = {
	inicial: [2, 5],
	basico: [2, 10],
	intermediario: [3, 12],
	avancado: [4, 20],
	superior: [5, 50],
};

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

function fractionParam(instance: ExerciseInstance, key: string): Fraction {
	return {
		numerator: numberParam(instance, key),
		denominator: numberParam(instance, key.replace("numerador", "denominador")),
	};
}

function parameterFractions(instance: ExerciseInstance): Fraction[] {
	const value = instance.parameters.fracoes;
	if (!Array.isArray(value)) {
		throw new TypeError("Parâmetro fracoes não é uma lista");
	}
	return value.map((item) => {
		if (typeof item !== "object" || item === null) {
			throw new TypeError("Fração inválida nos parâmetros");
		}
		const numerator = (item as Record<string, unknown>).numerador;
		const denominator = (item as Record<string, unknown>).denominador;
		if (typeof numerator !== "number" || typeof denominator !== "number") {
			throw new TypeError("Fração inválida nos parâmetros");
		}
		return { numerator, denominator };
	});
}

function assertCleanExplanation(instance: ExerciseInstance): void {
	expect(instance.explanation.length).toBeGreaterThan(0);
	expect(instance.explanation).not.toBe(instance.statement);
	expect(instance.explanation).not.toMatch(/undefined|NaN|Infinity|\{|\}/);
}

function assertDistinctDistractors(instance: ExerciseInstance): void {
	expect(instance.distractors).toHaveLength(3);
	expect(new Set(instance.distractors.map(String)).size).toBe(3);
}

function mean(values: readonly number[]): number {
	return values.reduce((total, value) => total + value, 0) / values.length;
}

function meanMagnitude(generatorId: GeneratorId, level: Level): number {
	return mean(
		SEEDS.map(
			(seed) =>
				exercise(generatorId, level, seed).difficulty.dimensions.magnitude,
		),
	);
}

function meanFamiliarity(generatorId: GeneratorId, level: Level): number {
	return mean(
		SEEDS.map(
			(seed) =>
				exercise(generatorId, level, seed).difficulty.dimensions.familiaridade,
		),
	);
}

describe("utilitários de fração", () => {
	test("faz parse, simplificação e comparação", () => {
		expect(parseFraction("6/8")).toEqual({ numerator: 6, denominator: 8 });
		expect(parseFraction(" 6 / 8 ")).toEqual({
			numerator: 6,
			denominator: 8,
		});
		expect(parseFraction("6⁄8")).toEqual({ numerator: 6, denominator: 8 });
		expect(parseFraction("1 3/4")).toBeNull();
		expect(parseFraction("3,4")).toBeNull();
		expect(parseFraction("-3/4")).toBeNull();
		expect(parseFraction("0/4")).toBeNull();

		expect(
			formatFraction(simplifyFraction({ numerator: 18, denominator: 24 })),
		).toBe("3/4");
		expect(isReducedFraction({ numerator: 6, denominator: 8 })).toBe(false);
		expect(isReducedFraction({ numerator: 3, denominator: 4 })).toBe(true);
		expect(
			fractionsEqual(
				{ numerator: 1, denominator: 2 },
				{
					numerator: 3,
					denominator: 6,
				},
			),
		).toBe(true);
		expect(
			compareFractions(
				{ numerator: 1, denominator: 3 },
				{
					numerator: 2,
					denominator: 5,
				},
			),
		).toBe(-1);
	});
});

describe("GER-FRA-001 — fração de uma quantidade", () => {
	test("mantém a quantidade, o fator e o resultado coerentes", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-FRA-001", level, seed);
				const numerator = numberParam(instance, "numerador");
				const denominator = numberParam(instance, "denominador");
				const quantity = numberParam(instance, "quantidade");
				const factor = numberParam(instance, "fator_escala");
				const result = numberParam(instance, "resultado");
				const simplified = {
					numerator: numberParam(instance, "numerador_simplificado"),
					denominator: numberParam(instance, "denominador_simplificado"),
				};
				const simplifiable = instance.parameters.simplificavel === true;
				const [minDenominator, maxDenominator] = DENOMINATOR_RANGES[level];

				expect(instance.answer_type).toBe("integer");
				expect(instance.expected_answer).toBe(result);
				expect(denominator).toBeGreaterThanOrEqual(minDenominator);
				expect(denominator).toBeLessThanOrEqual(maxDenominator);
				expect(quantity % denominator).toBe(0);
				expect(factor).toBe(quantity / denominator);
				expect(result).toBe(numerator * factor);
				expect(quantity).toBeLessThanOrEqual(
					numberParam(instance, "max_quantidade"),
				);
				expect(result).toBeLessThanOrEqual(
					numberParam(instance, "max_resultado"),
				);
				expect(numerator % denominator).not.toBe(0);
				if (simplifiable) {
					expect(gcd(numerator, denominator)).toBeGreaterThan(1);
				} else {
					expect(gcd(numerator, denominator)).toBe(1);
				}
				expect(simplified).toEqual(
					simplifyFraction({ numerator, denominator }),
				);
				expect(instance.statement).toContain(
					formatFraction({ numerator, denominator }),
				);
				expect(instance.explanation).toContain(formatNumber(result));
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				for (const distractor of instance.distractors) {
					expect(typeof distractor).toBe("number");
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}

				if (level === "inicial") {
					expect(simplifiable).toBe(false);
				}
				if (level === "avancado") {
					expect(simplifiable).toBe(true);
				}
				if (
					level === "inicial" ||
					level === "basico" ||
					level === "intermediario"
				) {
					expect(instance.parameters.tipo_fracao).toBe("propria");
				}
			}
		}
	});
});

describe("GER-FRA-002 — equivalência e simplificação", () => {
	test("mantém a relação de equivalência e a forma esperada", () => {
		for (const level of LEVELS) {
			const types = new Set<string>();
			for (const seed of SEEDS) {
				const instance = exercise("GER-FRA-002", level, seed);
				const type = stringParam(instance, "tipo");
				types.add(type);

				if (type === "simplificar") {
					const original = fractionParam(instance, "numerador_origem");
					const simplified = fractionParam(instance, "numerador_simplificado");
					const factor = numberParam(instance, "fator_comum");
					expect(instance.answer_type).toBe("fraction");
					expect(instance.parameters.forma_esperada).toBe("irredutivel");
					expect(instance.expected_answer).toBe(formatFraction(simplified));
					expect(original.numerator).toBe(simplified.numerator * factor);
					expect(original.denominator).toBe(simplified.denominator * factor);
					expect(isReducedFraction(simplified)).toBe(true);
					expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(
						true,
					);
					expect(isCorrectAnswer(instance, formatFraction(original))).toBe(
						false,
					);
					expect(
						isCorrectAnswer(
							instance,
							formatFraction({
								numerator: simplified.numerator * 2,
								denominator: simplified.denominator * 2,
							}),
						),
					).toBe(false);
					expect(instance.statement).toContain(formatFraction(original));
					expect(instance.explanation).toContain(formatFraction(simplified));
				} else {
					const base = fractionParam(instance, "numerador_origem");
					const multiplier = numberParam(instance, "multiplicador");
					const targetNumerator = numberParam(instance, "numerador_alvo");
					const targetDenominator = numberParam(instance, "denominador_alvo");
					const gap = stringParam(instance, "lacuna");
					const expected =
						gap === "numerador" ? targetNumerator : targetDenominator;
					expect(instance.answer_type).toBe("integer");
					expect(targetNumerator).toBe(base.numerator * multiplier);
					expect(targetDenominator).toBe(base.denominator * multiplier);
					expect(instance.expected_answer).toBe(expected);
					expect(numberParam(instance, "valor_alvo")).toBe(expected);
					expect(numberParam(instance, "valor_conhecido")).toBe(
						gap === "numerador" ? targetDenominator : targetNumerator,
					);
					expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(
						true,
					);
					expect(instance.statement).toContain(formatFraction(base));
					expect(instance.explanation).toContain(formatNumber(expected));
				}

				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
			}
			expect(types).toEqual(new Set(["simplificar", "completar"]));
		}
	});
});

describe("GER-FRA-003 — comparação de frações", () => {
	test("gera quatro frações distintas e uma resposta única", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-FRA-003", level, seed);
				const fractions = parameterFractions(instance);
				const sorted = [...fractions].sort(compareFractions);
				const target = stringParam(instance, "alvo");
				const expected =
					target === "maior" ? sorted[sorted.length - 1] : sorted[0];
				const criterion = stringParam(instance, "criterio");
				if (expected === undefined) {
					throw new Error("Fração esperada ausente");
				}

				expect(instance.answer_type).toBe("fraction");
				expect(fractions).toHaveLength(4);
				expect(new Set(fractions.map(formatFraction)).size).toBe(4);
				expect(fractions.every(isReducedFraction)).toBe(true);
				expect(
					fractions.every(
						(fraction) => fraction.numerator % fraction.denominator !== 0,
					),
				).toBe(true);
				expect(instance.expected_answer).toBe(formatFraction(expected));
				expect(instance.parameters.resposta).toBe(formatFraction(expected));
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
				expect(
					isCorrectAnswer(
						instance,
						formatFraction({
							numerator: expected.numerator * 2,
							denominator: expected.denominator * 2,
						}),
					),
				).toBe(true);
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);
				for (const distractor of instance.distractors) {
					expect(isCorrectAnswer(instance, distractor)).toBe(false);
				}
				for (const fraction of fractions) {
					expect(instance.statement).toContain(formatFraction(fraction));
				}
				expect(instance.explanation).toContain(formatFraction(expected));

				if (criterion === "mesmo_denominador") {
					expect(
						new Set(fractions.map((fraction) => fraction.denominator)).size,
					).toBe(1);
				} else if (criterion === "mesmo_numerador") {
					expect(
						new Set(fractions.map((fraction) => fraction.numerator)).size,
					).toBe(1);
				} else if (criterion === "um_meio") {
					const half = { numerator: 1, denominator: 2 };
					expect(
						fractions.some((fraction) => compareFractions(fraction, half) < 0),
					).toBe(true);
					expect(
						fractions.some((fraction) => compareFractions(fraction, half) > 0),
					).toBe(true);
				} else {
					expect(
						new Set(fractions.map((fraction) => fraction.denominator)).size,
					).toBeGreaterThan(1);
					expect(
						new Set(fractions.map((fraction) => fraction.numerator)).size,
					).toBeGreaterThan(1);
				}
			}
		}
	});
});

describe("progressão de frações", () => {
	test("aumenta magnitude e familiaridade do inicial ao superior", () => {
		for (const generatorId of FRACTION_GENERATORS) {
			expect(meanMagnitude(generatorId, "superior")).toBeGreaterThan(
				meanMagnitude(generatorId, "inicial"),
			);
			expect(meanFamiliarity(generatorId, "superior")).toBeGreaterThan(
				meanFamiliarity(generatorId, "inicial"),
			);
		}
	});

	test("varia as chaves de estrutura", () => {
		for (const generatorId of FRACTION_GENERATORS) {
			for (const level of LEVELS) {
				const keys = new Set(
					SEEDS.map(
						(seed) => exercise(generatorId, level, seed).metadata.structure_key,
					),
				);
				expect(keys.size).toBeGreaterThanOrEqual(20);
			}
		}
	});
});
