/// <reference types="bun" />
import { describe, expect, it } from "bun:test";

import {
	computeAchievementSparks,
	computeExerciseXp,
	getNextPatentDefinition,
	PATENT_DEFINITIONS,
	resolvePatentWithoutRegression,
	XP_RULES,
} from "./gamification-rules";

describe("regras de gamificação", () => {
	it("calcula XP de exercício respeitando revisão e desafio acima do nível", () => {
		expect(
			computeExerciseXp({
				correct: false,
				isReview: true,
				isAboveLevel: true,
			}),
		).toBe(0);
		expect(
			computeExerciseXp({
				correct: true,
				isReview: false,
				isAboveLevel: false,
			}),
		).toBe(XP_RULES.correctAnswer);
		expect(
			computeExerciseXp({
				correct: true,
				isReview: true,
				isAboveLevel: false,
			}),
		).toBe(XP_RULES.reviewAnswer);
		expect(
			computeExerciseXp({
				correct: true,
				isReview: false,
				isAboveLevel: true,
			}),
		).toBe(XP_RULES.aboveLevelAnswer);
	});

	it("promove patente conforme domínio médio e nunca regride", () => {
		expect(PATENT_DEFINITIONS).toHaveLength(9);
		expect(resolvePatentWithoutRegression("observador", 0.02)).toBe(
			"observador",
		);
		expect(resolvePatentWithoutRegression("observador", 0.45)).toBe(
			"estrategista",
		);
		expect(resolvePatentWithoutRegression("estrategista", 0.2)).toBe(
			"estrategista",
		);
		expect(resolvePatentWithoutRegression("pensador_quantitativo", 0.97)).toBe(
			"sabio_de_gauss",
		);
		expect(getNextPatentDefinition("sabio_de_gauss")).toBeNull();
	});

	it("calcula faíscas por raridade de conquista", () => {
		expect(computeAchievementSparks("common")).toBe(10);
		expect(computeAchievementSparks("epic")).toBe(60);
		expect(computeAchievementSparks("desconhecida")).toBe(10);
	});
});
