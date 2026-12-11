/// <reference types="bun" />
import { describe, expect, it } from "bun:test";

import { generateExercise } from "@gauss/generators";

import {
	nextStreak,
	readPendingSession,
	sanitizeParameters,
	toPublicExercise,
} from "./shared";

describe("sanitizeParameters", () => {
	it("remove chaves sensíveis em todos os níveis", () => {
		const sanitized = sanitizeParameters({
			valor_exato: 42,
			seguro: 1,
			nested: { resposta: "x", safe: 2 },
			lista: [{ media: 3, ok: 4 }],
		});

		expect(sanitized).toEqual({
			seguro: 1,
			nested: { safe: 2 },
			lista: [{ ok: 4 }],
		});
	});
});

describe("toPublicExercise", () => {
	it("não expõe gabarito ou explicação", () => {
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
