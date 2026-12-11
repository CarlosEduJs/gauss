import { describe, expect, test } from "bun:test";

import { GENERATOR_IDS, LEVELS, SKILL_IDS } from "@gauss/generators";

import {
	ACHIEVEMENT_SEEDS,
	buildGeneratorStatSeeds,
	buildTrackSeeds,
	loadCosmeticItemSeeds,
} from "./seed-data";
import { sanitizeSvg } from "./svg-sanitizer";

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

	test("carrega e sanitiza os cosméticos de assets/game e vincula ícones das conquistas", () => {
		const cosmetics = loadCosmeticItemSeeds();
		expect(cosmetics).toHaveLength(38); // 5 avatars + 6 badges + 6 frames + 9 ranks + 6 rewards + 6 titles
		const cosmeticCodes = new Set(cosmetics.map((c) => c.code));
		expect(cosmeticCodes.size).toBe(cosmetics.length);

		for (const item of cosmetics) {
			if (item.kind === "title") {
				expect(item.svg).toBe("");
			} else {
				expect(item.svg.startsWith("<svg")).toBe(true);
				expect(item.svg.includes("</svg>")).toBe(true);
			}
		}

		for (const ach of ACHIEVEMENT_SEEDS) {
			if (ach.iconCode) {
				expect(cosmeticCodes.has(ach.iconCode)).toBe(true);
			}
		}
	});

	test("sanitiza tags e atributos perigosos em SVGs", () => {
		const dirty =
			'<svg viewBox="0 0 10 10" onload="alert(1)"><script>evil()</script><circle cx="5" cy="5" r="4" onclick="hack()"/></svg>';
		const clean = sanitizeSvg(dirty, "test.svg");
		expect(clean).not.toContain("<script");
		expect(clean).not.toContain("onload");
		expect(clean).not.toContain("onclick");
		expect(clean).toContain("<circle");
	});
});
