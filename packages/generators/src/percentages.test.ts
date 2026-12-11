import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import {
	compareDecimals,
	decimalNumber,
	decimalsEqual,
	numberToDecimal,
	type ScaledDecimal,
} from "./decimals";
import { fractionsEqual, isReducedFraction, parseFraction } from "./fractions";
import {
	computePercentageOfQuantity,
	decimalToPercentage,
	fractionToPercentage,
	percentageToDecimal,
	percentageToFraction,
} from "./generators/percentage-shared";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const PERCENTAGE_GENERATORS = [
	"GER-POR-001",
	"GER-POR-002",
	"GER-POR-003",
	"GER-POR-004",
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

function scaled(value: number): ScaledDecimal {
	const decimal = numberToDecimal(value, 4);
	if (decimal === null) {
		throw new TypeError(`Decimal inválido: ${value}`);
	}
	return decimal;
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
	for (const distractor of instance.distractors) {
		expect(isCorrectAnswer(instance, distractor)).toBe(false);
	}
}

describe("normalização de respostas percentuais", () => {
	const baseInstance = exercise("GER-POR-003", "inicial", 1);
	const sample25: ExerciseInstance = {
		...baseInstance,
		answer_type: "percentage",
		expected_answer: 25,
		accepted_answers: [],
	};
	const sample12_5: ExerciseInstance = {
		...baseInstance,
		answer_type: "percentage",
		expected_answer: 12.5,
		accepted_answers: [],
	};

	test("aceita representações válidas equivalentes", () => {
		expect(isCorrectAnswer(sample25, 25)).toBe(true);
		expect(isCorrectAnswer(sample25, "25")).toBe(true);
		expect(isCorrectAnswer(sample25, "25%")).toBe(true);
		expect(isCorrectAnswer(sample25, "25 %")).toBe(true);
		expect(isCorrectAnswer(sample25, "25,0%")).toBe(true);
		expect(isCorrectAnswer(sample25, "+25%")).toBe(true);
		expect(isCorrectAnswer(sample12_5, "12,5%")).toBe(true);
		expect(isCorrectAnswer(sample12_5, "12.5%")).toBe(true);
		expect(isCorrectAnswer(sample12_5, "12 , 5 %")).toBe(true);
	});

	test("rejeita entradas inválidas ou fora do intervalo", () => {
		expect(isCorrectAnswer(sample25, "-10%")).toBe(false);
		expect(isCorrectAnswer(sample25, "110%")).toBe(false);
		expect(isCorrectAnswer(sample25, "25%%")).toBe(false);
		expect(isCorrectAnswer(sample25, "1/4")).toBe(false);
		expect(isCorrectAnswer(sample25, "abc")).toBe(false);
		expect(isCorrectAnswer(sample25, "25,0.0%")).toBe(false);
	});
});

describe("GER-POR-001 — representação e conversão de porcentagens", () => {
	test("gera conversões exatas e respeita os limites de cada nível", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-POR-001", level, seed);
				const tipo = stringParam(instance, "tipo");
				expect(instance.skill_id).toBe("rel.porcentagens");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				if (level === "inicial") {
					expect([
						"porcentagem_para_decimal",
						"decimal_para_porcentagem",
					]).toContain(tipo);
				}

				if (tipo === "porcentagem_para_decimal") {
					expect(instance.answer_type).toBe("decimal");
					const pct = scaled(numberParam(instance, "percentual"));
					const dec = scaled(numberParam(instance, "decimal"));
					expect(decimalsEqual(percentageToDecimal(pct), dec)).toBe(true);
					expect(isCorrectAnswer(instance, decimalNumber(dec))).toBe(true);
				} else if (tipo === "decimal_para_porcentagem") {
					expect(instance.answer_type).toBe("percentage");
					const pct = scaled(numberParam(instance, "percentual"));
					const dec = scaled(numberParam(instance, "decimal"));
					expect(decimalsEqual(decimalToPercentage(dec), pct)).toBe(true);
					expect(isCorrectAnswer(instance, `${decimalNumber(pct)}%`)).toBe(
						true,
					);
				} else if (tipo === "fracao_para_porcentagem") {
					expect(instance.answer_type).toBe("percentage");
					const pct = scaled(numberParam(instance, "percentual"));
					const num = numberParam(instance, "numerador");
					const den = numberParam(instance, "denominador");
					const computed = fractionToPercentage(
						{ numerator: num, denominator: den },
						2,
					);
					expect(computed).not.toBeNull();
					if (computed !== null) {
						expect(decimalsEqual(computed, pct)).toBe(true);
					}
					expect(isCorrectAnswer(instance, decimalNumber(pct))).toBe(true);
				} else {
					expect(tipo).toBe("porcentagem_para_fracao");
					expect(instance.answer_type).toBe("fraction");
					expect(stringParam(instance, "forma_esperada")).toBe("irredutivel");
					const pct = scaled(numberParam(instance, "percentual"));
					const expectedFraction = percentageToFraction(pct);
					const parsed = parseFraction(String(instance.expected_answer));
					expect(parsed).not.toBeNull();
					if (parsed !== null) {
						expect(isReducedFraction(parsed)).toBe(true);
						expect(fractionsEqual(parsed, expectedFraction)).toBe(true);
					}
				}
			}
		}
	});
});

describe("GER-POR-002 — porcentagem de uma quantidade", () => {
	test("calcula a parte exata e respeita os limites de cada nível", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-POR-002", level, seed);
				expect(instance.skill_id).toBe("rel.porcentagens");
				expect(instance.answer_type).toBe("decimal");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const pct = scaled(numberParam(instance, "percentual"));
				const qty = numberParam(instance, "quantidade");
				const res = scaled(numberParam(instance, "resultado"));
				const maxResult = numberParam(instance, "max_resultado");
				const maxScale = numberParam(instance, "max_casas_decimais");

				expect(Number.isInteger(qty)).toBe(true);
				expect(qty).toBeGreaterThan(0);
				expect(decimalNumber(res)).toBeGreaterThan(0);
				expect(decimalNumber(res)).toBeLessThanOrEqual(maxResult);
				expect(res.scale).toBeLessThanOrEqual(maxScale);

				const computed = computePercentageOfQuantity(pct, qty, maxScale);
				expect(computed).not.toBeNull();
				if (computed !== null) {
					expect(decimalsEqual(computed, res)).toBe(true);
				}
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-POR-003 — parte, todo e porcentagem", () => {
	test("mantém a relação exata parte = percentual × todo ÷ 100", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-POR-003", level, seed);
				expect(instance.skill_id).toBe("rel.porcentagens");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const tipo = stringParam(instance, "tipo");
				const parte = scaled(numberParam(instance, "parte"));
				const todo = numberParam(instance, "todo");
				const pct = scaled(numberParam(instance, "percentual"));

				if (level === "inicial") {
					expect(tipo).toBe("porcentagem");
				}
				expect(Number.isInteger(todo)).toBe(true);
				expect(decimalNumber(parte)).toBeGreaterThan(0);
				expect(decimalNumber(parte)).toBeLessThanOrEqual(todo);

				const computed = computePercentageOfQuantity(pct, todo, 4);
				expect(computed).not.toBeNull();
				if (computed !== null) {
					expect(decimalsEqual(computed, parte)).toBe(true);
				}

				if (tipo === "porcentagem") {
					expect(instance.answer_type).toBe("percentage");
					expect(instance.expected_answer).toBe(decimalNumber(pct));
				} else {
					expect(tipo).toBe("todo");
					expect(instance.answer_type).toBe("decimal");
					expect(instance.expected_answer).toBe(todo);
				}
			}
		}
	});
});

describe("GER-POR-004 — comparação de porcentagens", () => {
	test("gera quatro candidatos distintos com maior e menor únicos", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-POR-004", level, seed);
				expect(instance.skill_id).toBe("rel.porcentagens");
				expect(instance.answer_type).toBe("percentage");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const alvo = stringParam(instance, "alvo");
				const candidatos = instance.parameters.candidatos as Array<{
					percentual: number;
					quantidade: number;
					valor: number;
				}>;
				expect(Array.isArray(candidatos)).toBe(true);
				expect(candidatos).toHaveLength(4);

				const percents = new Set(candidatos.map((c) => c.percentual));
				const values = new Set(candidatos.map((c) => c.valor));
				expect(percents.size).toBe(4);
				expect(values.size).toBe(4);

				for (const item of candidatos) {
					const computed = computePercentageOfQuantity(
						scaled(item.percentual),
						item.quantidade,
						4,
					);
					expect(computed).not.toBeNull();
					if (computed !== null) {
						expect(decimalsEqual(computed, scaled(item.valor))).toBe(true);
					}
				}

				const sorted = [...candidatos].sort((a, b) =>
					compareDecimals(scaled(a.valor), scaled(b.valor)),
				);
				const expectedWinner = alvo === "maior" ? sorted[3] : sorted[0];
				expect(expectedWinner).toBeDefined();
				if (expectedWinner !== undefined) {
					expect(instance.expected_answer).toBe(expectedWinner.percentual);
				}
			}
		}
	});
});

describe("registro dos geradores de porcentagens", () => {
	test("registra os quatro geradores em rel.porcentagens", () => {
		for (const id of PERCENTAGE_GENERATORS) {
			const generator = getGenerator(id);
			expect(generator.id).toBe(id);
			expect(generator.skillId).toBe("rel.porcentagens");
		}
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of PERCENTAGE_GENERATORS) {
			const first = getGenerator(id).generate("intermediario", {
				seed: 20260512,
				sequenceIndex: 0,
			});
			const second = getGenerator(id).generate("intermediario", {
				seed: 20260512,
				sequenceIndex: 0,
			});
			expect(first).toEqual(second);
		}
	});
});
