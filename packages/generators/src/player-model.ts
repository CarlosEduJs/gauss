import { evaluateEstimationAccuracy, isCorrectAnswer } from "./answer";
import { SKILL_GRAPH, SKILLS_BY_AREA, type SkillArea } from "./graph";
import { type GeneratorId, SKILL_IDS, type SkillId } from "./ids";
import type { Level } from "./levels";
import type { AnswerValue, ExerciseInstance } from "./types";

export interface SkillState {
	skillId: SkillId;
	rating: number;
	mastery: number;
	attempts: number;
	correctCount: number;
	streak: number;
	avgTimeMs: number;
	reviewInterval: number;
	roundsUntilReview: number;
	weakSpot: boolean;
}

export interface PlayerModel {
	playerId: string;
	skills: Record<SkillId, SkillState>;
	recentKeys: string[];
	lastGeneratorId: GeneratorId | null;
	totalRounds: number;
}

export interface EvaluationInput {
	exercise: ExerciseInstance;
	answer: AnswerValue;
	timeMs: number;
}

export interface EvaluationResult {
	correct: boolean;
	performance: number;
	previousRating: number;
	newRating: number;
	points: number;
	showExplanation: boolean;
	model: PlayerModel;
}

export const EXPECTED_TIME_MS: Record<Level, number> = {
	inicial: 12000,
	basico: 16000,
	intermediario: 22000,
	avancado: 30000,
	superior: 40000,
};

const RECENT_KEYS_WINDOW = 20;

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function ratingToMastery(rating: number): number {
	return clamp((rating - 1) / 4, 0, 1);
}

export function expectedSuccessProbability(
	rating: number,
	difficultyScore: number,
): number {
	return 1 / (1 + 10 ** ((difficultyScore - rating) / 1.5));
}

export function computePerformance(
	correct: boolean,
	timeMs: number,
	level: Level,
): number {
	if (!correct) {
		return 0;
	}
	const expectedTime = EXPECTED_TIME_MS[level];
	if (timeMs <= expectedTime) {
		return 1;
	}
	const slowRatio = (timeMs - expectedTime) / expectedTime;
	return clamp(1 - 0.35 * slowRatio, 0.65, 1);
}

export function createInitialSkillState(
	skillId: SkillId,
	initialRating = 1.5,
): SkillState {
	const rating = clamp(initialRating, 1, 5);
	return {
		skillId,
		rating,
		mastery: ratingToMastery(rating),
		attempts: 0,
		correctCount: 0,
		streak: 0,
		avgTimeMs: 0,
		reviewInterval: 1,
		roundsUntilReview: 0,
		weakSpot: false,
	};
}

export function createPlayerModel(
	playerId: string,
	initialRating = 1.5,
): PlayerModel {
	const skills = Object.fromEntries(
		SKILL_IDS.map((skillId) => [
			skillId,
			createInitialSkillState(skillId, initialRating),
		]),
	) as Record<SkillId, SkillState>;

	return {
		playerId,
		skills,
		recentKeys: [],
		lastGeneratorId: null,
		totalRounds: 0,
	};
}

export function evaluateAndUpdatePlayer(
	model: PlayerModel,
	input: EvaluationInput,
): EvaluationResult {
	const { exercise, answer, timeMs } = input;
	const skillId = exercise.skill_id;
	const current = model.skills[skillId];

	const isEstimation = exercise.challenge_type === "estimativa";
	const estimationEval = isEstimation
		? evaluateEstimationAccuracy(exercise, answer)
		: null;
	const correct = estimationEval
		? estimationEval.correct
		: isCorrectAnswer(exercise, answer);
	const basePerf = computePerformance(correct, timeMs, exercise.level);
	const performance =
		estimationEval && correct ? basePerf * estimationEval.accuracy : basePerf;
	const expectedP = expectedSuccessProbability(
		current.rating,
		exercise.difficulty.score,
	);
	const kFactor = current.attempts < 10 ? 0.45 : 0.25;
	const newRating = clamp(
		current.rating + kFactor * (performance - expectedP),
		1,
		5,
	);

	const nextAttempts = current.attempts + 1;
	const nextCorrect = current.correctCount + (correct ? 1 : 0);
	const nextAvgTime =
		current.attempts === 0 ? timeMs : current.avgTimeMs * 0.7 + timeMs * 0.3;

	const weakPerformance = estimationEval
		? estimationEval.accuracy < 0.7
		: performance < 0.85;

	let nextStreak = current.streak;
	let nextReviewInterval = current.reviewInterval;
	let nextRoundsUntilReview = current.roundsUntilReview;
	let nextWeakSpot = current.weakSpot;

	if (performance === 0) {
		nextStreak = 0;
		nextReviewInterval = 1;
		nextRoundsUntilReview = 2;
		nextWeakSpot = true;
	} else if (weakPerformance) {
		nextStreak += 1;
		nextReviewInterval = Math.max(1, current.reviewInterval);
		nextRoundsUntilReview = 3;
		nextWeakSpot = true;
	} else {
		nextStreak += 1;
		nextReviewInterval = Math.min(32, current.reviewInterval * 2);
		nextRoundsUntilReview = nextReviewInterval;
		nextWeakSpot = nextStreak >= 2 ? false : current.weakSpot;
	}

	const nextSkills = { ...model.skills };

	// Decrement countdown on other practiced skills
	for (const id of SKILL_IDS) {
		if (id === skillId) {
			continue;
		}
		const state = nextSkills[id];
		if (state.attempts > 0 && state.roundsUntilReview > 0) {
			nextSkills[id] = {
				...state,
				roundsUntilReview: state.roundsUntilReview - 1,
			};
		}
	}

	nextSkills[skillId] = {
		skillId,
		rating: newRating,
		mastery: ratingToMastery(newRating),
		attempts: nextAttempts,
		correctCount: nextCorrect,
		streak: nextStreak,
		avgTimeMs: nextAvgTime,
		reviewInterval: nextReviewInterval,
		roundsUntilReview: nextRoundsUntilReview,
		weakSpot: nextWeakSpot,
	};

	// Soft prior propagation to unstarted related skills
	const deltaPrior = correct ? 0.05 : -0.05;
	for (const relatedId of SKILL_GRAPH[skillId].related) {
		const relatedState = nextSkills[relatedId];
		if (relatedState.attempts === 0) {
			const adjustedRating = clamp(relatedState.rating + deltaPrior, 1, 2.5);
			nextSkills[relatedId] = {
				...relatedState,
				rating: adjustedRating,
				mastery: ratingToMastery(adjustedRating),
			};
		}
	}

	const structureKey = exercise.metadata.structure_key;
	const nextRecentKeys =
		structureKey !== ""
			? [...model.recentKeys, structureKey].slice(-RECENT_KEYS_WINDOW)
			: [...model.recentKeys];

	const basePoints = 100 * exercise.difficulty.score;
	const speedBonus = correct ? Math.round(50 * (performance - 0.65)) : 0;
	const points = correct ? Math.max(20, basePoints + speedBonus) : 0;

	return {
		correct,
		performance,
		previousRating: current.rating,
		newRating,
		points,
		showExplanation: !correct || weakPerformance,
		model: {
			playerId: model.playerId,
			skills: nextSkills,
			recentKeys: nextRecentKeys,
			lastGeneratorId: exercise.generator_id,
			totalRounds: model.totalRounds + 1,
		},
	};
}

export interface PlacementObservation {
	area: SkillArea;
	correct: boolean;
	performance: number;
	difficultyScore: number;
}

export function applyPlacementResults(
	model: PlayerModel,
	observations: readonly PlacementObservation[],
): PlayerModel {
	const nextSkills = { ...model.skills };

	for (const area of Object.keys(SKILLS_BY_AREA) as SkillArea[]) {
		const areaObs = observations.filter((obs) => obs.area === area);
		if (areaObs.length === 0) {
			continue;
		}
		const avgScore =
			areaObs.reduce(
				(sum, obs) =>
					sum + (obs.correct ? obs.difficultyScore * obs.performance : 1.0),
				0,
			) / areaObs.length;
		const areaRating = clamp(avgScore, 1.2, 3.5);
		for (const skillId of SKILLS_BY_AREA[area]) {
			const state = nextSkills[skillId];
			if (state.attempts === 0) {
				nextSkills[skillId] = {
					...state,
					rating: areaRating,
					mastery: ratingToMastery(areaRating),
				};
			}
		}
	}

	return {
		...model,
		skills: nextSkills,
	};
}
