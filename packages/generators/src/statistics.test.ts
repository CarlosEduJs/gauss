import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import { fractionsEqual, isReducedFraction, parseFraction } from "./fractions";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const STATISTICS_GENERATORS = [
	"GER-EST-001",
	"GER-EST-002",
	"GER-EST-003",
	"GER-EST-004",
	"GER-EST-005",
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

describe("GER-EST-001 — probabilidade básica", () => {
	test("gera fração irredutível exata para casos favoráveis / possíveis", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-EST-001", level, seed);
				expect(instance.skill_id).toBe("est.probabilidade-basica");
				expect(instance.answer_type).toBe("fraction");
				expect(stringParam(instance, "forma_esperada")).toBe("irredutivel");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const fav = numberParam(instance, "favoraveis");
				const pos = numberParam(instance, "possiveis");
				const parsed = parseFraction(String(instance.expected_answer));
				expect(parsed).not.toBeNull();
				if (parsed !== null) {
					expect(isReducedFraction(parsed)).toBe(true);
					expect(
						fractionsEqual(parsed, { numerator: fav, denominator: pos }),
					).toBe(true);
				}
			}
		}
	});
});

describe("GER-EST-002 — frequência", () => {
	test("mantém soma das categorias e frequência relativa exata", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-EST-002", level, seed);
				expect(instance.skill_id).toBe("est.frequencia");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const tipo = stringParam(instance, "tipo");
				const counts = instance.parameters.contagens as number[];
				const total = numberParam(instance, "total");
				expect(counts.reduce((acc, v) => acc + v, 0)).toBe(total);

				if (tipo === "frequencia_absoluta") {
					expect(instance.answer_type).toBe("integer");
					const idx = numberParam(instance, "indice_alvo");
					expect(instance.expected_answer).toBe(counts[idx] ?? -1);
				} else {
					expect(tipo).toBe("frequencia_relativa");
					expect(instance.answer_type).toBe("percentage");
					expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(
						true,
					);
				}
			}
		}
	});
});

describe("GER-EST-003 — média", () => {
	test("mantém soma = quantidade × média em média direta e termo ausente", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-EST-003", level, seed);
				expect(instance.skill_id).toBe("est.media");
				expect(instance.answer_type).toBe("decimal");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const values = instance.parameters.valores as number[];
				const count = numberParam(instance, "quantidade");
				const sum = numberParam(instance, "soma");
				const mean = numberParam(instance, "media");
				expect(values).toHaveLength(count);
				expect(values.reduce((acc, v) => acc + v, 0)).toBe(sum);
				expect(Math.abs(count * mean - sum)).toBeLessThan(1e-9);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-EST-004 — comparação de probabilidades", () => {
	test("compara chances com totais diferentes via produtos cruzados", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-EST-004", level, seed);
				expect(instance.skill_id).toBe("est.comparacao-de-probabilidades");
				expect(instance.answer_type).toBe("comparison_symbol");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 2);

				const favA = numberParam(instance, "fav_a");
				const posA = numberParam(instance, "pos_a");
				const favB = numberParam(instance, "fav_b");
				const posB = numberParam(instance, "pos_b");
				const prodA = favA * posB;
				const prodB = favB * posA;
				const expected = prodA === prodB ? "=" : prodA < prodB ? "<" : ">";
				expect(instance.expected_answer).toBe(expected);
				expect(isCorrectAnswer(instance, expected)).toBe(true);
			}
		}
	});
});

describe("GER-EST-005 — estimativas", () => {
	test("escolhe a única melhor estimativa arredondada entre quatro opções", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-EST-005", level, seed);
				expect(instance.skill_id).toBe("est.estimativas");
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

describe("registro dos geradores de probabilidade e estatística", () => {
	test("registra os cinco geradores com suas habilidades", () => {
		expect(getGenerator("GER-EST-001").skillId).toBe(
			"est.probabilidade-basica",
		);
		expect(getGenerator("GER-EST-002").skillId).toBe("est.frequencia");
		expect(getGenerator("GER-EST-003").skillId).toBe("est.media");
		expect(getGenerator("GER-EST-004").skillId).toBe(
			"est.comparacao-de-probabilidades",
		);
		expect(getGenerator("GER-EST-005").skillId).toBe("est.estimativas");
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of STATISTICS_GENERATORS) {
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
