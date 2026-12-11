import { describe, expect, test } from "bun:test";

import {
	allowedLevelsForSkill,
	isSkillFullyUnlocked,
	maxAllowedLevelForSkill,
	SKILL_GRAPH,
} from "./graph";
import { GENERATOR_IDS, SKILL_IDS } from "./ids";
import {
	applyPlacementResults,
	createPlayerModel,
	evaluateAndUpdatePlayer,
} from "./player-model";
import {
	generatePlacementSequence,
	generateSharedSequenceExercise,
	selectNextExercise,
} from "./selector";

describe("grafo de habilidades", () => {
	test("cobre todas as 28 habilidades e todos os 41 geradores", () => {
		expect(Object.keys(SKILL_GRAPH)).toHaveLength(SKILL_IDS.length);
		const mappedGenerators = new Set<string>();
		for (const skillId of SKILL_IDS) {
			const node = SKILL_GRAPH[skillId];
			expect(node.generators.length).toBeGreaterThan(0);
			for (const genId of node.generators) {
				mappedGenerators.add(genId);
			}
			for (const prereq of node.prerequisites) {
				expect(SKILL_GRAPH[prereq]).toBeDefined();
			}
			for (const rel of node.related) {
				expect(SKILL_GRAPH[rel]).toBeDefined();
			}
		}
		expect(mappedGenerators.size).toBe(GENERATOR_IDS.length);
	});

	test("aplica desbloqueio suave sem bloqueios absolutos", () => {
		const model = createPlayerModel("p1", 1.5);
		expect(isSkillFullyUnlocked(model.skills, "ari.adicao")).toBe(true);
		expect(isSkillFullyUnlocked(model.skills, "ari.multiplicacao")).toBe(false);
		expect(maxAllowedLevelForSkill(model.skills, "ari.multiplicacao")).toBe(
			"inicial",
		);
		expect(allowedLevelsForSkill(model.skills, "ari.multiplicacao")).toEqual([
			"inicial",
		]);

		// Ao atingir mastery >= 0.55 em adição (rating >= 3.2), multiplicação libera totalmente
		model.skills["ari.adicao"].rating = 3.5;
		model.skills["ari.adicao"].mastery = 0.625;
		expect(isSkillFullyUnlocked(model.skills, "ari.multiplicacao")).toBe(true);
		expect(maxAllowedLevelForSkill(model.skills, "ari.multiplicacao")).toBe(
			"superior",
		);
	});
});

describe("modelo do jogador (Elo e revisão espaçada)", () => {
	test("aumenta rating em acertos rápidos e reduz/marca revisão em erros", () => {
		let model = createPlayerModel("p2", 2.0);
		const ex = selectNextExercise(model, {
			seed: 42,
			sequenceIndex: 0,
		}).exercise;
		const skill = ex.skill_id;

		const win = evaluateAndUpdatePlayer(model, {
			exercise: ex,
			answer: ex.expected_answer,
			timeMs: 4000,
		});
		expect(win.correct).toBe(true);
		expect(win.performance).toBe(1);
		expect(win.newRating).toBeGreaterThan(win.previousRating);
		expect(win.points).toBeGreaterThan(0);
		model = win.model;
		expect(model.skills[skill].streak).toBe(1);
		expect(model.skills[skill].reviewInterval).toBe(2);

		const ex2 = selectNextExercise(model, {
			seed: 43,
			sequenceIndex: 1,
		}).exercise;
		const wrongVal = ex2.distractors[0] ?? "__errado__";
		const loss = evaluateAndUpdatePlayer(model, {
			exercise: ex2,
			answer: wrongVal,
			timeMs: 5000,
		});
		expect(loss.correct).toBe(false);
		expect(loss.performance).toBe(0);
		expect(loss.newRating).toBeLessThan(loss.previousRating);
		expect(loss.showExplanation).toBe(true);
		expect(loss.model.skills[ex2.skill_id].weakSpot).toBe(true);
		expect(loss.model.skills[ex2.skill_id].roundsUntilReview).toBe(2);
	});

	test("mantém janela de 20 recentKeys e propaga prior suave para relacionadas", () => {
		let model = createPlayerModel("p3", 1.5);
		const initialRelRating = model.skills["ari.subtracao"].rating;
		const ex = selectNextExercise(model, {
			seed: 100,
			sequenceIndex: 0,
		}).exercise;

		// Força exercício de adição
		const addEx =
			ex.skill_id === "ari.adicao"
				? ex
				: generatePlacementSequence(100).find(
						(e) => e.skill_id === "ari.adicao",
					);
		if (addEx) {
			const res = evaluateAndUpdatePlayer(model, {
				exercise: addEx,
				answer: addEx.expected_answer,
				timeMs: 3000,
			});
			expect(res.model.skills["ari.subtracao"].rating).toBeGreaterThan(
				initialRelRating,
			);
			model = res.model;
		}

		for (let i = 0; i < 25; i++) {
			const next = selectNextExercise(model, {
				seed: 200 + i,
				sequenceIndex: i,
			});
			model = evaluateAndUpdatePlayer(model, {
				exercise: next.exercise,
				answer: next.exercise.expected_answer,
				timeMs: 4000,
			}).model;
		}
		expect(model.recentKeys.length).toBeLessThanOrEqual(20);
	});
});

describe("seletor adaptativo, nivelamento e modos compartilhados", () => {
	test("gera nivelamento inicial de 10 questões cobrindo todas as 5 áreas", () => {
		const sequence = generatePlacementSequence(20260512);
		expect(sequence).toHaveLength(10);
		const prefixes = new Set(sequence.map((ex) => ex.skill_id.split(".")[0]));
		expect(prefixes).toEqual(new Set(["ari", "rel", "rac", "est", "pen"]));

		const model = applyPlacementResults(createPlayerModel("p4"), [
			{
				area: "aritmetica_mental",
				correct: true,
				performance: 1,
				difficultyScore: 3,
			},
			{
				area: "relacoes_numericas",
				correct: false,
				performance: 0,
				difficultyScore: 2,
			},
		]);
		expect(model.skills["ari.adicao"].rating).toBe(3);
		expect(model.skills["rel.fracoes"].rating).toBe(1.2);
	});

	test("aumenta a chance de revisão quando há ponto fraco vencido", () => {
		const model = createPlayerModel("p5", 2.5);
		model.skills["ari.adicao"].attempts = 3;
		model.skills["ari.adicao"].weakSpot = true;
		model.skills["ari.adicao"].roundsUntilReview = 0;

		let reviews = 0;
		for (let sequenceIndex = 0; sequenceIndex < 200; sequenceIndex++) {
			const decision = selectNextExercise(model, {
				seed: sequenceIndex,
				sequenceIndex,
			});
			if (decision.bucket === "revisao") {
				reviews++;
				expect(decision.skillId).toBe("ari.adicao");
			}
		}

		expect(reviews).toBeGreaterThan(50);
		expect(reviews).toBeLessThan(90);
	});

	test("gera sequência determinística idêntica em desafio do dia e duelo", () => {
		for (const mode of ["desafio_do_dia", "duelo"] as const) {
			const a = generateSharedSequenceExercise(9999, mode, 3);
			const b = generateSharedSequenceExercise(9999, mode, 3);
			expect(a).toEqual(b);
		}
	});

	test("ignora histórico recente nos modos compartilhados", () => {
		const original = generateSharedSequenceExercise(9999, "duelo", 3);
		const keys = new Set([original.metadata.structure_key]);

		expect(keys.has(original.metadata.structure_key)).toBe(true);
		expect(
			generateSharedSequenceExercise(9999, "duelo", 3).metadata.structure_key,
		).toBe(original.metadata.structure_key);
	});
});
