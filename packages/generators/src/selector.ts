import {
	allowedLevelsForSkill,
	isSkillFullyUnlocked,
	SKILL_GRAPH,
	SKILLS_BY_AREA,
	type SkillArea,
} from "./graph";
import {
	GENERATOR_IDS,
	type GeneratorId,
	SKILL_IDS,
	type SkillId,
} from "./ids";
import { LEVEL_INDEX, type Level } from "./levels";
import type { PlayerModel, SkillState } from "./player-model";
import { generateExercise } from "./registry";
import { deriveSeed, Rng } from "./rng";
import type { ExerciseInstance } from "./types";

export type SelectionBucket = "atual" | "revisao" | "desafio";
export type SharedMode = "desafio_do_dia" | "duelo";

export interface SelectionOptions {
	seed: number;
	sequenceIndex?: number;
	focusArea?: SkillArea;
}

export interface SelectionDecision {
	bucket: SelectionBucket;
	skillId: SkillId;
	generatorId: GeneratorId;
	level: Level;
	exercise: ExerciseInstance;
}

function levelFromTargetScore(
	targetScore: number,
	allowed: readonly Level[],
): Level {
	let best = allowed[0] ?? "inicial";
	let bestDist = Number.POSITIVE_INFINITY;
	for (const level of allowed) {
		const dist = Math.abs(LEVEL_INDEX[level] - targetScore);
		if (dist < bestDist) {
			bestDist = dist;
			best = level;
		}
	}
	return best;
}

function pickGeneratorForSkill(
	skillId: SkillId,
	lastGeneratorId: GeneratorId | null,
	rng: Rng,
): GeneratorId {
	const generators = SKILL_GRAPH[skillId].generators;
	if (generators.length > 1 && lastGeneratorId !== null) {
		const filtered = generators.filter((id) => id !== lastGeneratorId);
		if (filtered.length > 0) {
			return rng.pick(filtered);
		}
	}
	return rng.pick(generators);
}

function candidateSkills(
	model: PlayerModel,
	focusArea?: SkillArea,
): SkillState[] {
	const pool = focusArea ? SKILLS_BY_AREA[focusArea] : SKILL_IDS;
	return pool.map((id) => model.skills[id]);
}

function chooseReviewSkill(
	pool: readonly SkillState[],
	rng: Rng,
): SkillState | null {
	const due = pool.filter(
		(state) => state.attempts > 0 && state.roundsUntilReview <= 0,
	);
	if (due.length === 0) {
		return null;
	}
	const sorted = [...due].sort((a, b) => {
		if (a.weakSpot !== b.weakSpot) {
			return a.weakSpot ? -1 : 1;
		}
		if (a.roundsUntilReview !== b.roundsUntilReview) {
			return a.roundsUntilReview - b.roundsUntilReview;
		}
		return a.mastery - b.mastery;
	});
	const topCandidates = sorted.slice(0, Math.min(3, sorted.length));
	return rng.pick(topCandidates);
}

function chooseChallengeSkill(
	model: PlayerModel,
	pool: readonly SkillState[],
	rng: Rng,
): SkillState | null {
	const unlockedNew = pool.filter(
		(state) =>
			state.attempts === 0 && isSkillFullyUnlocked(model.skills, state.skillId),
	);
	if (unlockedNew.length > 0 && rng.chance(0.5)) {
		return rng.pick(unlockedNew);
	}
	const experienced = pool.filter((state) => state.rating >= 2.0);
	if (experienced.length > 0) {
		return rng.pick(experienced);
	}
	return null;
}

function chooseCurrentSkill(
	model: PlayerModel,
	pool: readonly SkillState[],
	rng: Rng,
): SkillState {
	const unlocked = pool.filter((state) =>
		isSkillFullyUnlocked(model.skills, state.skillId),
	);
	const effectivePool = unlocked.length > 0 ? unlocked : pool;
	const sorted = [...effectivePool].sort((a, b) => a.attempts - b.attempts);
	const slice = sorted.slice(0, Math.min(5, sorted.length));
	return rng.pick(slice);
}

export function selectNextExercise(
	model: PlayerModel,
	options: SelectionOptions,
): SelectionDecision {
	const sequenceIndex = options.sequenceIndex ?? model.totalRounds;
	const derived = deriveSeed(options.seed, "SELECTOR", sequenceIndex);
	const rng = new Rng(derived);
	const pool = candidateSkills(model, options.focusArea);

	const urgentWeak = pool.some(
		(state) =>
			state.attempts > 0 && state.weakSpot && state.roundsUntilReview <= 0,
	);

	const reviewChance = urgentWeak ? 0.35 : 0.2;
	const challengeChance = 0.1;
	const roll = rng.next();

	let bucket: SelectionBucket;
	if (roll < reviewChance) {
		bucket = "revisao";
	} else if (roll < reviewChance + challengeChance) {
		bucket = "desafio";
	} else {
		bucket = "atual";
	}

	let selectedState: SkillState | null = null;
	if (bucket === "revisao") {
		selectedState = chooseReviewSkill(pool, rng);
		if (selectedState === null) {
			bucket = "atual";
		}
	} else if (bucket === "desafio") {
		selectedState = chooseChallengeSkill(model, pool, rng);
		if (selectedState === null) {
			bucket = "atual";
		}
	}

	if (selectedState === null) {
		selectedState = chooseCurrentSkill(model, pool, rng);
	}

	const allowed = allowedLevelsForSkill(model.skills, selectedState.skillId);
	const currentDiscount = selectedState.rating >= 4.5 ? 0.2 : 0.7;
	let targetScore = selectedState.rating - currentDiscount;
	if (bucket === "revisao") {
		targetScore = selectedState.rating - 0.5;
	} else if (bucket === "desafio") {
		targetScore = selectedState.rating + 0.8;
	}

	const level = levelFromTargetScore(targetScore, allowed);
	const generatorId = pickGeneratorForSkill(
		selectedState.skillId,
		model.lastGeneratorId,
		rng,
	);
	const exercise = generateExercise(generatorId, level, {
		seed: options.seed,
		sequenceIndex,
		recentKeys: model.recentKeys,
	});

	return {
		bucket,
		skillId: selectedState.skillId,
		generatorId,
		level,
		exercise,
	};
}

export function generatePlacementSequence(seed: number): ExerciseInstance[] {
	const rng = new Rng(deriveSeed(seed, "PLACEMENT", 0));
	const areas: SkillArea[] = [
		"aritmetica_mental",
		"relacoes_numericas",
		"raciocinio_matematico",
		"probabilidade_e_estatistica",
		"pensamento_quantitativo",
	];
	const exercises: ExerciseInstance[] = [];
	const recentKeys: string[] = [];

	let seq = 0;
	for (const area of areas) {
		const skills = SKILLS_BY_AREA[area];
		const chosenSkills = rng.shuffle(skills).slice(0, 2);
		for (let idx = 0; idx < chosenSkills.length; idx++) {
			const skillId = chosenSkills[idx] as SkillId;
			const generatorId = rng.pick(SKILL_GRAPH[skillId].generators);
			const level: Level = idx === 0 ? "basico" : "intermediario";
			const ex = generateExercise(generatorId, level, {
				seed,
				sequenceIndex: seq,
				recentKeys,
			});
			recentKeys.push(ex.metadata.structure_key);
			exercises.push(ex);
			seq++;
		}
	}

	return exercises;
}

export function generateSharedSequenceExercise(
	seedBase: number,
	mode: SharedMode,
	sequenceIndex: number,
): ExerciseInstance {
	const rng = new Rng(deriveSeed(seedBase, mode.toUpperCase(), sequenceIndex));
	const generatorId = rng.pick(GENERATOR_IDS);
	// Progressive difficulty curve for daily challenge / duel
	const levelPool: readonly Level[] =
		sequenceIndex < 2
			? ["inicial", "basico"]
			: sequenceIndex < 5
				? ["basico", "intermediario"]
				: sequenceIndex < 8
					? ["intermediario", "avancado"]
					: ["avancado", "superior"];
	const level = rng.pick(levelPool);
	return generateExercise(generatorId, level, {
		seed: seedBase,
		sequenceIndex,
	});
}
