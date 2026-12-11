import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const QUANTITATIVE_GENERATORS = [
	"GER-PEN-001",
	"GER-PEN-002",
	"GER-PEN-003",
	"GER-PEN-004",
	"GER-PEN-005",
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

function assertCleanExplanation(instance: ExerciseInstance): void {
	expect(instance.explanation.length).toBeGreaterThan(0);
	expect(instance.explanation).not.toBe(instance.statement);
	expect(instance.explanation).not.toMatch(/undefined|NaN|Infinity|\{|\}/);
}

function assertDistinctDistractors(
	instance: ExerciseInstance,
	expectedCount: number,
): void {
	expect(instance.distractors).toHaveLength(expectedCount);
	expect(
		new Set(instance.distractors.map((item) => JSON.stringify(item))).size,
	).toBe(expectedCount);
	for (const distractor of instance.distractors) {
		expect(isCorrectAnswer(instance, distractor)).toBe(false);
	}
}

describe("GER-PEN-001 — comparação de valores", () => {
	test("compara valores totais corretamente em todos os níveis", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PEN-001", level, seed);
				expect(instance.skill_id).toBe("pen.comparacao-de-valores");
				expect(instance.answer_type).toBe("comparison_symbol");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 2);

				const left = numberParam(instance, "valor_esquerda");
				const right = numberParam(instance, "valor_direita");
				const expected = left === right ? "=" : left < right ? "<" : ">";
				expect(instance.expected_answer).toBe(expected);
				expect(isCorrectAnswer(instance, expected)).toBe(true);
			}
		}
	});
});

describe("GER-PEN-002 — preço por unidade", () => {
	test("calcula preço unitário exato e compara pacotes", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PEN-002", level, seed);
				expect(instance.skill_id).toBe("pen.preco-por-unidade");
				assertCleanExplanation(instance);

				const tipo = stringParam(instance, "tipo");
				if (tipo === "preco_unitario") {
					expect(instance.answer_type).toBe("decimal");
					assertDistinctDistractors(instance, 3);
					expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(
						true,
					);
				} else {
					expect(tipo).toBe("comparacao_pacotes");
					expect(instance.answer_type).toBe("comparison_symbol");
					assertDistinctDistractors(instance, 2);
					expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(
						true,
					);
				}
			}
		}
	});
});

describe("GER-PEN-003 — variação percentual", () => {
	test("calcula aumentos, descontos e taxas percentuais exatas", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PEN-003", level, seed);
				expect(instance.skill_id).toBe("pen.variacao-percentual");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const tipo = stringParam(instance, "tipo");
				if (tipo === "taxa_variacao") {
					expect(instance.answer_type).toBe("percentage");
				} else {
					expect(instance.answer_type).toBe("decimal");
				}
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-PEN-004 — escalas", () => {
	test("converte medidas reais e no mapa mantendo a escala exata", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PEN-004", level, seed);
				expect(instance.skill_id).toBe("pen.escalas");
				expect(instance.answer_type).toBe("decimal");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const scale = numberParam(instance, "escala");
				const cm = numberParam(instance, "medida_cm");
				const real = numberParam(instance, "medida_real");
				const unit = stringParam(instance, "unidade_real");
				const divisor = unit === "m" ? 100 : 100000;
				expect(Math.abs((cm * scale) / divisor - real)).toBeLessThan(1e-9);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-PEN-005 — estimativas quantitativas", () => {
	test("seleciona a melhor estimativa prática entre quatro opções", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PEN-005", level, seed);
				expect(instance.skill_id).toBe("pen.estimativas-quantitativas");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const exact = numberParam(instance, "valor_exato");
				const estimate = numberParam(instance, "estimativa");
				expect(instance.expected_answer).toBe(estimate);
				const distBest = Math.abs(exact - estimate);
				for (const d of instance.distractors) {
					expect(Math.abs(exact - Number(d))).toBeGreaterThan(distBest * 2);
				}
			}
		}
	});
});

describe("registro dos geradores de pensamento quantitativo", () => {
	test("registra os cinco geradores com suas habilidades", () => {
		expect(getGenerator("GER-PEN-001").skillId).toBe(
			"pen.comparacao-de-valores",
		);
		expect(getGenerator("GER-PEN-002").skillId).toBe("pen.preco-por-unidade");
		expect(getGenerator("GER-PEN-003").skillId).toBe("pen.variacao-percentual");
		expect(getGenerator("GER-PEN-004").skillId).toBe("pen.escalas");
		expect(getGenerator("GER-PEN-005").skillId).toBe(
			"pen.estimativas-quantitativas",
		);
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of QUANTITATIVE_GENERATORS) {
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
