import { describe, expect, test } from "bun:test";

import { evaluateEstimationAccuracy, isCorrectAnswer } from "./answer";
import type { GeneratorId } from "./ids";
import { LEVELS, type Level } from "./levels";
import { createPlayerModel, evaluateAndUpdatePlayer } from "./player-model";
import { getGenerator } from "./registry";
import type { ExerciseInstance } from "./types";

const SEEDS = Array.from({ length: 30 }, (_, index) => index + 1);
const CHALLENGE_GENERATORS = [
	"GER-DES-001",
	"GER-DES-002",
	"GER-DES-003",
	"GER-DES-004",
	"GER-DES-005",
	"GER-DES-006",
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

describe("tipos de desafio expandidos", () => {
	test("GER-DES-001 (verdadeiro_ou_falso) aceita boolean e texto em português", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const ex = exercise("GER-DES-001", level, seed);
				expect(ex.challenge_type).toBe("verdadeiro_ou_falso");
				expect(ex.answer_type).toBe("boolean");
				const expected = ex.expected_answer as boolean;
				expect(isCorrectAnswer(ex, expected)).toBe(true);
				expect(isCorrectAnswer(ex, expected ? "verdadeiro" : "falso")).toBe(
					true,
				);
				expect(isCorrectAnswer(ex, expected ? "v" : "f")).toBe(true);
				expect(isCorrectAnswer(ex, !expected)).toBe(false);
			}
		}
	});

	test("GER-DES-002 (estimativa) pontua por proximidade no avaliador e no Elo", () => {
		const ex = exercise("GER-DES-002", "intermediario", 10);
		expect(ex.challenge_type).toBe("estimativa");
		const exact = Number(ex.parameters.valor_exato);
		const tolerance = Number(ex.parameters.tolerancia);

		const exactEval = evaluateEstimationAccuracy(ex, exact);
		expect(exactEval.correct).toBe(true);
		expect(exactEval.accuracy).toBe(1);

		const closeEval = evaluateEstimationAccuracy(
			ex,
			exact + Math.floor(tolerance * 0.4),
		);
		expect(closeEval.correct).toBe(true);
		expect(closeEval.accuracy).toBeGreaterThan(0.5);
		expect(closeEval.accuracy).toBeLessThan(1);

		const farEval = evaluateEstimationAccuracy(ex, exact + tolerance + 10);
		expect(farEval.correct).toBe(false);
		expect(farEval.accuracy).toBe(0);

		const model = createPlayerModel("est1", 2.0);
		const update = evaluateAndUpdatePlayer(model, {
			exercise: ex,
			answer: exact + Math.floor(tolerance * 0.4),
			timeMs: 5000,
		});
		expect(update.correct).toBe(true);
		expect(update.performance).toBeLessThan(1);
		expect(update.performance).toBeGreaterThan(0.5);
	});

	test("GER-DES-003 (conta_reversa) gera termo ausente válido", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const ex = exercise("GER-DES-003", level, seed);
				expect(ex.challenge_type).toBe("conta_reversa");
				expect(ex.answer_type).toBe("integer");
				expect(isCorrectAnswer(ex, ex.expected_answer)).toBe(true);
			}
		}
	});

	test("GER-DES-004 (quebra_cabeca) valida expressões equivalentes com os mesmos números", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const ex = exercise("GER-DES-004", level, seed);
				expect(ex.challenge_type).toBe("quebra_cabeca");
				expect(ex.answer_type).toBe("expression");
				expect(isCorrectAnswer(ex, ex.expected_answer)).toBe(true);
				expect(isCorrectAnswer(ex, "1 + 1 + 9999")).toBe(false);
			}
		}
	});

	test("GER-DES-005 (mercadinho) e GER-DES-006 (sequencia) funcionam em todos os níveis", () => {
		for (const level of LEVELS) {
			for (const seed of SEEDS) {
				const mkt = exercise("GER-DES-005", level, seed);
				expect(mkt.challenge_type).toBe("mercadinho");
				expect(mkt.answer_type).toBe("decimal");
				expect(isCorrectAnswer(mkt, mkt.expected_answer)).toBe(true);

				const seq = exercise("GER-DES-006", level, seed);
				expect(seq.challenge_type).toBe("sequencia");
				expect(seq.answer_type).toBe("integer");
				expect(isCorrectAnswer(seq, seq.expected_answer)).toBe(true);
			}
		}
	});

	test("mantém determinismo com a mesma semente", () => {
		for (const id of CHALLENGE_GENERATORS) {
			const a = getGenerator(id).generate("intermediario", {
				seed: 20260512,
				sequenceIndex: 0,
			});
			const b = getGenerator(id).generate("intermediario", {
				seed: 20260512,
				sequenceIndex: 0,
			});
			expect(a).toEqual(b);
		}
	});
});
