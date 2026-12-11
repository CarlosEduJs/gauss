import { describe, expect, test } from "bun:test";

import { isCorrectAnswer } from "./answer";
import { compareRationals, rationalKey } from "./generators/magnitude-shared";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);
const MAGNITUDE_GENERATORS = [
	"GER-CMP-001",
	"GER-CMP-002",
	"GER-CMP-003",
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

describe("normalização de representation e comparison_symbol", () => {
	const baseCmp1 = exercise("GER-CMP-001", "inicial", 1);
	const sampleRep: ExerciseInstance = {
		...baseCmp1,
		answer_type: "representation",
		expected_answer: "3/4",
		accepted_answers: [],
	};
	const baseCmp2 = exercise("GER-CMP-002", "inicial", 1);
	const sampleSymbol: ExerciseInstance = {
		...baseCmp2,
		answer_type: "comparison_symbol",
		expected_answer: ">",
		accepted_answers: [],
	};

	test("aceita representações racionais equivalentes em formatos distintos", () => {
		expect(isCorrectAnswer(sampleRep, "3/4")).toBe(true);
		expect(isCorrectAnswer(sampleRep, "3 / 4")).toBe(true);
		expect(isCorrectAnswer(sampleRep, "0,75")).toBe(true);
		expect(isCorrectAnswer(sampleRep, "0.75")).toBe(true);
		expect(isCorrectAnswer(sampleRep, 0.75)).toBe(true);
		expect(isCorrectAnswer(sampleRep, "75%")).toBe(true);
		expect(isCorrectAnswer(sampleRep, "75 %")).toBe(true);
		expect(isCorrectAnswer(sampleRep, "0,7")).toBe(false);
		expect(isCorrectAnswer(sampleRep, "-0,75")).toBe(false);
	});

	test("valida símbolos relacionais", () => {
		expect(isCorrectAnswer(sampleSymbol, ">")).toBe(true);
		expect(isCorrectAnswer(sampleSymbol, " > ")).toBe(true);
		expect(isCorrectAnswer(sampleSymbol, "<")).toBe(false);
		expect(isCorrectAnswer(sampleSymbol, "=")).toBe(false);
		expect(isCorrectAnswer(sampleSymbol, ">=")).toBe(false);
	});
});

describe("GER-CMP-001 — comparação entre representações mistas", () => {
	test("gera quatro candidatos distintos em representações variadas", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-CMP-001", level, seed);
				expect(instance.skill_id).toBe("rel.comparacao-de-grandezas");
				expect(instance.answer_type).toBe("representation");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const formats = instance.parameters.formatos as string[];
				const candidates = instance.parameters.candidatos as string[];
				const rationals = instance.parameters.valores_racionais as Array<{
					numerador: number;
					denominador: number;
				}>;
				const alvo = stringParam(instance, "alvo");

				expect(candidates).toHaveLength(4);
				expect(rationals).toHaveLength(4);
				const minDistinct = level === "inicial" || level === "basico" ? 2 : 3;
				expect(new Set(formats).size).toBeGreaterThanOrEqual(minDistinct);

				const keys = new Set(
					rationals.map((r) =>
						rationalKey({ numerator: r.numerador, denominator: r.denominador }),
					),
				);
				expect(keys.size).toBe(4);

				const indexed = rationals.map((r, index) => ({
					display: candidates[index] as string,
					rational: { numerator: r.numerador, denominator: r.denominador },
				}));
				indexed.sort((a, b) => compareRationals(a.rational, b.rational));
				const expected = alvo === "maior" ? indexed[3] : indexed[0];
				expect(instance.expected_answer).toBe(expected?.display ?? "");
			}
		}
	});
});

describe("GER-CMP-002 — relação de ordem entre duas representações", () => {
	test("compara formatos distintos com símbolo exato", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-CMP-002", level, seed);
				expect(instance.skill_id).toBe("rel.comparacao-de-grandezas");
				expect(instance.answer_type).toBe("comparison_symbol");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 2);

				const leftFmt = stringParam(instance, "formato_esquerda");
				const rightFmt = stringParam(instance, "formato_direita");
				const rel = stringParam(instance, "relacao");
				expect(leftFmt).not.toBe(rightFmt);
				expect(["<", ">", "="]).toContain(rel);
				expect(instance.expected_answer).toBe(rel);
				expect(isCorrectAnswer(instance, rel)).toBe(true);
			}
		}
	});
});

describe("GER-CMP-003 — equivalência entre representações distintas", () => {
	test("gera referência e exatamente uma candidata equivalente em outro formato", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const instance = exercise("GER-CMP-003", level, seed);
				expect(instance.skill_id).toBe("rel.comparacao-de-grandezas");
				expect(instance.answer_type).toBe("representation");
				assertCleanExplanation(instance);
				assertDistinctDistractors(instance, 3);

				const refFmt = stringParam(instance, "formato_referencia");
				const ansFmt = stringParam(instance, "formato_correta");
				const refDisplay = stringParam(instance, "referencia");
				expect(refFmt).not.toBe(ansFmt);
				expect(isCorrectAnswer(instance, refDisplay)).toBe(true);
				expect(isCorrectAnswer(instance, instance.expected_answer)).toBe(true);
			}
		}
	});
});

describe("registro dos geradores de comparação de grandezas", () => {
	test("registra os três geradores em rel.comparacao-de-grandezas", () => {
		for (const id of MAGNITUDE_GENERATORS) {
			const generator = getGenerator(id);
			expect(generator.id).toBe(id);
			expect(generator.skillId).toBe("rel.comparacao-de-grandezas");
		}
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of MAGNITUDE_GENERATORS) {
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
