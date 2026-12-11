import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import { gcd } from "./fractions";
import { ratiosEqual, simplifyRatio } from "./generators/ratio-shared";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const RATIO_PROPORTION_GENERATORS = [
	"GER-RAZ-001",
	"GER-RAZ-002",
	"GER-PRO-001",
	"GER-PRO-002",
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

function parseRatioText(value: string): {
	antecedent: number;
	consequent: number;
} {
	const [left, right] = value.split(":");
	return { antecedent: Number(left), consequent: Number(right) };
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

describe("normalização de respostas em razão", () => {
	const irreducible = exercise("GER-RAZ-001", "inicial", 1);
	const sampleIrreducible: ExerciseInstance = {
		...irreducible,
		answer_type: "ratio",
		expected_answer: "3:4",
		accepted_answers: [],
		parameters: { ...irreducible.parameters, forma_esperada: "irredutivel" },
	};
	const sampleEquivalent: ExerciseInstance = {
		...sampleIrreducible,
		parameters: { ...irreducible.parameters, forma_esperada: "equivalente" },
	};

	test("aceita representações válidas conforme forma_esperada", () => {
		expect(isCorrectAnswer(sampleIrreducible, "3:4")).toBe(true);
		expect(isCorrectAnswer(sampleIrreducible, "3 : 4")).toBe(true);
		expect(isCorrectAnswer(sampleIrreducible, "3/4")).toBe(true);
		expect(isCorrectAnswer(sampleIrreducible, "6:8")).toBe(false);
		expect(isCorrectAnswer(sampleEquivalent, "6:8")).toBe(true);
	});

	test("rejeita entradas inválidas ou invertidas", () => {
		expect(isCorrectAnswer(sampleIrreducible, "0:4")).toBe(false);
		expect(isCorrectAnswer(sampleIrreducible, "-3:4")).toBe(false);
		expect(isCorrectAnswer(sampleIrreducible, "4:3")).toBe(false);
		expect(isCorrectAnswer(sampleIrreducible, "3:4:5")).toBe(false);
		expect(isCorrectAnswer(sampleIrreducible, "abc")).toBe(false);
	});
});

describe("GER-RAZ-001 — representação e simplificação de razões", () => {
	test("gera razões irredutíveis coerentes em todos os níveis", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAZ-001", level, seed);
				expect(instance.skill_id).toBe("rel.razoes");
				expect(instance.answer_type).toBe("ratio");
				expect(stringParam(instance, "forma_esperada")).toBe("irredutivel");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const valueA = numberParam(instance, "valor_a");
				const valueB = numberParam(instance, "valor_b");
				const ant = numberParam(instance, "antecedente");
				const cons = numberParam(instance, "consequente");
				const factor = numberParam(instance, "fator_simplificacao");
				const maxTerm = numberParam(instance, "max_termo");

				expect(factor).toBeGreaterThanOrEqual(2);
				expect(valueA).toBe(ant * factor);
				expect(valueB).toBe(cons * factor);
				expect(valueA).toBeLessThanOrEqual(maxTerm);
				expect(valueB).toBeLessThanOrEqual(maxTerm);
				expect(gcd(ant, cons)).toBe(1);
				expect(gcd(valueA, valueB)).toBe(factor);
				expect(instance.expected_answer).toBe(`${ant}:${cons}`);
				expect(isCorrectAnswer(instance, `${ant}:${cons}`)).toBe(true);
			}
		}
	});
});

describe("GER-RAZ-002 — divisão em partes proporcionais", () => {
	test("mantém parte_a + parte_b = total e resposta exata", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-RAZ-002", level, seed);
				expect(instance.skill_id).toBe("rel.razoes");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const rA = numberParam(instance, "razao_a");
				const rB = numberParam(instance, "razao_b");
				const factor = numberParam(instance, "fator");
				const partA = numberParam(instance, "parte_a");
				const partB = numberParam(instance, "parte_b");
				const total = numberParam(instance, "total");
				const maxTotal = numberParam(instance, "max_total");
				const target = stringParam(instance, "alvo");

				expect(gcd(rA, rB)).toBe(1);
				expect(rA).not.toBe(rB);
				expect(factor).toBeGreaterThanOrEqual(2);
				expect(partA).toBe(rA * factor);
				expect(partB).toBe(rB * factor);
				expect(partA + partB).toBe(total);
				expect(total).toBeLessThanOrEqual(maxTotal);
				expect(instance.expected_answer).toBe(target === "a" ? partA : partB);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-PRO-001 — termo desconhecido em uma proporção", () => {
	test("mantém a × d = b × c em todas as posições", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PRO-001", level, seed);
				expect(instance.skill_id).toBe("rel.proporcoes");
				expect(instance.answer_type).toBe("integer");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const a = numberParam(instance, "a");
				const b = numberParam(instance, "b");
				const c = numberParam(instance, "c");
				const d = numberParam(instance, "d");
				const maxTerm = numberParam(instance, "max_termo");
				const pos = stringParam(instance, "posicao_incognita") as
					| "a"
					| "b"
					| "c"
					| "d";

				expect(a * d).toBe(b * c);
				expect(Math.max(a, b, c, d)).toBeLessThanOrEqual(maxTerm);
				const map = { a, b, c, d };
				expect(instance.expected_answer).toBe(map[pos]);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("GER-PRO-002 — equivalência de proporções", () => {
	test("gera quatro candidatas com exatamente uma equivalente", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-PRO-002", level, seed);
				expect(instance.skill_id).toBe("rel.proporcoes");
				expect(instance.answer_type).toBe("ratio");
				expect(stringParam(instance, "forma_esperada")).toBe("equivalente");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance);

				const ref = {
					antecedent: numberParam(instance, "referencia_a"),
					consequent: numberParam(instance, "referencia_b"),
				};
				const candidates = instance.parameters.candidatos as string[];
				expect(candidates).toHaveLength(4);

				const equivalent = candidates.filter((item) =>
					ratiosEqual(ref, parseRatioText(item)),
				);
				expect(equivalent).toHaveLength(1);
				expect(equivalent[0]).toBe(String(instance.expected_answer));
				expect(
					simplifyRatio(parseRatioText(String(instance.expected_answer))),
				).toEqual(simplifyRatio(ref));
			}
		}
	});
});

describe("registro dos geradores de razões e proporções", () => {
	test("registra os quatro geradores em rel.razoes e rel.proporcoes", () => {
		expect(getGenerator("GER-RAZ-001").skillId).toBe("rel.razoes");
		expect(getGenerator("GER-RAZ-002").skillId).toBe("rel.razoes");
		expect(getGenerator("GER-PRO-001").skillId).toBe("rel.proporcoes");
		expect(getGenerator("GER-PRO-002").skillId).toBe("rel.proporcoes");
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of RATIO_PROPORTION_GENERATORS) {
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
