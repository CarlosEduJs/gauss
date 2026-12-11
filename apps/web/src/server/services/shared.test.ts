/// <reference types="bun" />
import { describe, expect, it } from "bun:test";

import { GENERATOR_IDS, generateExercise } from "@gauss/generators";

import { nextStreak, readPendingSession, toPublicExercise } from "./shared";

function key(parameters: Record<string, unknown>, name: string): unknown {
	return parameters[name];
}

describe("toPublicExercise", () => {
	it("não expõe gabarito, explicação ou distratores brutos", () => {
		const exercise = generateExercise("GER-ARI-001", "basico", {
			seed: 123,
			sequenceIndex: 0,
		});
		const publicExercise = toPublicExercise(exercise);

		expect(publicExercise.exercise_id).toBe(exercise.exercise_id);
		expect(publicExercise.sequence_index).toBe(0);
		expect(publicExercise).not.toHaveProperty("expected_answer");
		expect(publicExercise).not.toHaveProperty("explanation");
		expect(publicExercise).not.toHaveProperty("accepted_answers");
		expect(publicExercise).not.toHaveProperty("distractors");
		expect(publicExercise.options).toHaveLength(
			exercise.distractors.length + 1,
		);
	});

	it("remove campos de resposta conhecidos dos parâmetros", () => {
		const cases: Array<[Parameters<typeof generateExercise>[0], string]> = [
			["GER-ARI-001", "resultado"],
			["GER-ARI-002", "diferenca"],
			["GER-ARI-004", "quociente"],
			["GER-ARI-004", "resto"],
			["GER-ARI-005", "partes"],
			["GER-DEC-001", "valor_posicional"],
			["GER-RAC-001", "termos"],
			["GER-CMP-002", "relacao"],
			["GER-PEN-001", "valor_esquerda"],
			["GER-PEN-001", "valor_direita"],
			["GER-PEN-005", "estimativa"],
			["GER-PEN-005", "valor_exato"],
			["GER-DES-001", "valor_exato"],
			["GER-DES-001", "afirmacao_verdadeira"],
		];

		for (const [generatorId, forbiddenKey] of cases) {
			const publicExercise = toPublicExercise(
				generateExercise(generatorId, "basico", {
					seed: 123,
					sequenceIndex: 0,
				}),
			);
			expect(
				key(publicExercise.parameters, forbiddenKey),
				`${generatorId} não deve expor ${forbiddenKey}`,
			).toBeUndefined();
		}
	});

	it("envia todas as opções, incluindo a correta, de forma determinística", () => {
		for (const generatorId of GENERATOR_IDS) {
			const exercise = generateExercise(generatorId, "basico", {
				seed: 123,
				sequenceIndex: 0,
			});
			const publicExercise = toPublicExercise(exercise);
			const repeated = toPublicExercise(
				generateExercise(generatorId, "basico", {
					seed: 123,
					sequenceIndex: 0,
				}),
			);
			const optionKeys = publicExercise.options.map((option) =>
				JSON.stringify(option),
			);

			expect(optionKeys).toContain(JSON.stringify(exercise.expected_answer));
			expect(optionKeys).toHaveLength(exercise.distractors.length + 1);
			expect(new Set(optionKeys).size).toBe(optionKeys.length);
			expect(repeated.options).toEqual(publicExercise.options);
		}
	});
});

describe("readPendingSession", () => {
	it("retorna null para valor vazio", () => {
		expect(readPendingSession(null)).toBeNull();
	});

	it("lê contexto de trilha", () => {
		expect(
			readPendingSession({
				track: { trackId: "track", stepId: "step" },
			}),
		).toEqual({ track: { trackId: "track", stepId: "step" } });
	});
});

describe("nextStreak", () => {
	const today = "2026-01-10";

	it("inicia sequência no primeiro dia", () => {
		expect(nextStreak(null, 0, 0, today)).toEqual({
			currentStreakDays: 1,
			longestStreakDays: 1,
		});
	});

	it("mantém sequência no mesmo dia", () => {
		expect(nextStreak(today, 3, 5, today)).toEqual({
			currentStreakDays: 3,
			longestStreakDays: 5,
		});
	});

	it("incrementa sequência no dia seguinte", () => {
		expect(nextStreak("2026-01-09", 3, 5, today)).toEqual({
			currentStreakDays: 4,
			longestStreakDays: 5,
		});
	});

	it("atualiza recorde ao passar do maior valor", () => {
		expect(nextStreak("2026-01-09", 7, 7, today)).toEqual({
			currentStreakDays: 8,
			longestStreakDays: 8,
		});
	});

	it("reinicia sequência após intervalo", () => {
		expect(nextStreak("2026-01-01", 10, 12, today)).toEqual({
			currentStreakDays: 1,
			longestStreakDays: 12,
		});
	});
});
