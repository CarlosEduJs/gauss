import { describe, expect, test } from "bun:test";

import { GENERATOR_IDS, LEVELS, SKILL_IDS } from "@gauss/generators";

import {
	ACHIEVEMENT_SEEDS,
	buildGeneratorStatSeeds,
	buildTrackSeeds,
} from "./seed-data";

describe("catálogo de seed do Gauss", () => {
	test("gera 28 trilhas e 4 passos por trilha cobrindo todas as habilidades", () => {
		const { tracks, steps } = buildTrackSeeds();
		expect(tracks).toHaveLength(SKILL_IDS.length);
		expect(steps).toHaveLength(SKILL_IDS.length * 4);
		expect(new Set(tracks.map((t) => t.skillId)).size).toBe(SKILL_IDS.length);
		expect(new Set(tracks.map((t) => t.slug)).size).toBe(SKILL_IDS.length);
	});

	test("gera conquistas únicas e positivas", () => {
		expect(ACHIEVEMENT_SEEDS.length).toBeGreaterThanOrEqual(14);
		const codes = new Set(ACHIEVEMENT_SEEDS.map((a) => a.code));
		expect(codes.size).toBe(ACHIEVEMENT_SEEDS.length);
		for (const item of ACHIEVEMENT_SEEDS) {
			expect(item.points).toBeGreaterThanOrEqual(0);
		}
	});

	test("gera estatísticas iniciais para todos os geradores e níveis", () => {
		const stats = buildGeneratorStatSeeds();
		expect(stats).toHaveLength(GENERATOR_IDS.length * LEVELS.length);
		for (const row of stats) {
			expect(row.attempts).toBe(0);
			expect(row.correctCount).toBe(0);
			expect(row.avgDifficulty).toBeGreaterThanOrEqual(1);
			expect(row.avgDifficulty).toBeLessThanOrEqual(5);
			expect(row.accuracy).toBe(0.8);
		}
	});
});
