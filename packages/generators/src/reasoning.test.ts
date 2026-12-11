import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const REASONING_GENERATORS = [
	"GER-RAC-001",
	"GER-RAC-002",
	"GER-RAC-003",
	"GER-RAC-004",
	"GER-RAC-005",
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

describe("GER-RAC-001 — sequências numéricas", () => {
	test("gera sequências válidas e consistentes em todos os níveis", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAC-001", level, seed);
				expect(instance.skill_id).toBe("rac.sequencias-numericas");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const terms = instance.parameters.termos as number[];
				const gapIndex = numberParam(instance, "indice_lacuna");
				const maxTerm = numberParam(instance, "max_termo");
				expect(terms.length).toBeGreaterThanOrEqual(5);
				expect(
					terms.every((t) => Number.isInteger(t) && t >= 1 && t <= maxTerm),
				).toBe(true);
				expect(instance.expected_answer).toBe(terms[gapIndex] ?? -1);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-RAC-002 — regularidades", () => {
	test("gera pares entrada → saída coerentes com a regra", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAC-002", level, seed);
				expect(instance.skill_id).toBe("rac.regularidades");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const inputs = instance.parameters.entradas as number[];
				const outputs = instance.parameters.saidas as number[];
				const maxOutput = numberParam(instance, "max_saida");
				expect(inputs.length).toBeGreaterThanOrEqual(3);
				expect(outputs).toHaveLength(inputs.length);
				expect(outputs.every((o) => o >= 1 && o <= maxOutput)).toBe(true);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-RAC-003 — termos desconhecidos", () => {
	test("mantém a igualdade verdadeira ao substituir a incógnita", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAC-003", level, seed);
				expect(instance.skill_id).toBe("rac.termos-desconhecidos");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const estrutura = stringParam(instance, "estrutura");
				const a = numberParam(instance, "a");
				const b = numberParam(instance, "b");
				const c = numberParam(instance, "c");
				const x = numberParam(instance, "resultado");
				expect(instance.expected_answer).toBe(x);

				if (estrutura === "a_mais_x") expect(a + x).toBe(c);
				else if (estrutura === "a_menos_x") expect(a - x).toBe(c);
				else if (estrutura === "x_menos_a") expect(x - a).toBe(c);
				else if (estrutura === "a_vezes_x") expect(a * x).toBe(c);
				else if (estrutura === "x_div_a") expect(x / a).toBe(c);
				else if (estrutura === "ax_mais_b") expect(a * x + b).toBe(c);
				else expect(a * x - b).toBe(c);
			}
		}
	});
});

describe("GER-RAC-004 — igualdades e desigualdades", () => {
	test("compara expressões com símbolo relacional exato", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAC-004", level, seed);
				expect(instance.skill_id).toBe("rac.igualdades-e-desigualdades");
				expect(instance.answer_type).toBe("comparison_symbol");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 2);

				const leftVal = numberParam(instance, "valor_esquerda");
				const rightVal = numberParam(instance, "valor_direita");
				const rel = stringParam(instance, "relacao");
				const expectedRel =
					leftVal === rightVal ? "=" : leftVal < rightVal ? "<" : ">";
				expect(rel).toBe(expectedRel);
				expect(instance.expected_answer).toBe(expectedRel);
				expect(isCorrectAnswer(instance, expectedRel)).toBe(true);
			}
		}
	});
});

describe("GER-RAC-005 — relações entre operações", () => {
	test("deduz o resultado exato a partir da igualdade fornecida", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAC-005", level, seed);
				expect(instance.skill_id).toBe("rac.relacoes-entre-operacoes");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const res = numberParam(instance, "resultado");
				const maxRes = numberParam(instance, "max_resultado");
				expect(res).toBeGreaterThanOrEqual(1);
				expect(res).toBeLessThanOrEqual(maxRes);
				expect(instance.expected_answer).toBe(res);
				expect(isCorrectAnswer(instance, res)).toBe(true);
			}
		}
	});
});

describe("registro dos geradores de raciocínio matemático", () => {
	test("registra os cinco geradores com suas habilidades", () => {
		expect(getGenerator("GER-RAC-001").skillId).toBe(
			"rac.sequencias-numericas",
		);
		expect(getGenerator("GER-RAC-002").skillId).toBe("rac.regularidades");
		expect(getGenerator("GER-RAC-003").skillId).toBe(
			"rac.termos-desconhecidos",
		);
		expect(getGenerator("GER-RAC-004").skillId).toBe(
			"rac.igualdades-e-desigualdades",
		);
		expect(getGenerator("GER-RAC-005").skillId).toBe(
			"rac.relacoes-entre-operacoes",
		);
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of REASONING_GENERATORS) {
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
