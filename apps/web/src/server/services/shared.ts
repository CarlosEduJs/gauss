import {
	buildPublicExerciseView,
	createPlayerModel,
	type ExerciseInstance,
	type PlayerModel,
	type SkillState,
} from "@gauss/generators";

export interface PublicExercise {
	exercise_id: string;
	generator_id: string;
	skill_id: string;
	challenge_type: string;
	level: string;
	statement: string;
	answer_type: string;
	parameters: Record<string, unknown>;
	options: unknown[];
	sequence_index: number;
}

export interface TrackContext {
	trackId: string;
	stepId: string;
}

export interface PendingSession {
	exercise?: ExerciseInstance;
	track?: TrackContext;
}

export function toPublicExercise(exercise: ExerciseInstance): PublicExercise {
	const view = buildPublicExerciseView(exercise);
	return {
		exercise_id: exercise.exercise_id,
		generator_id: exercise.generator_id,
		skill_id: exercise.skill_id,
		challenge_type: exercise.challenge_type,
		level: exercise.level,
		statement: exercise.statement,
		answer_type: exercise.answer_type,
		parameters: view.parameters,
		options: view.options,
		sequence_index: exercise.metadata.sequence_index,
	};
}

export function buildPlayerModel(
	userId: string,
	states: SkillState[],
	recentKeys: string[],
	totalRounds: number,
): PlayerModel {
	const model = createPlayerModel(userId);
	for (const state of states) {
		model.skills[state.skillId] = state;
	}
	model.recentKeys = recentKeys;
	model.totalRounds = totalRounds;
	return model;
}

export function readPendingSession(
	value: Record<string, unknown> | null,
): PendingSession | null {
	if (!value || typeof value !== "object") {
		return null;
	}
	return value as PendingSession;
}

export function randomSeed(): number {
	return Math.floor(Math.random() * 2_147_483_647);
}

const SAO_PAULO_DATE = new Intl.DateTimeFormat("en-CA", {
	timeZone: "America/Sao_Paulo",
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

export function todayInSaoPaulo(now = new Date()): string {
	return SAO_PAULO_DATE.format(now);
}

function previousDay(date: string): string {
	const parsed = new Date(`${date}T00:00:00.000Z`);
	parsed.setUTCDate(parsed.getUTCDate() - 1);
	return parsed.toISOString().slice(0, 10);
}

export function nextStreak(
	lastPlayedOn: string | null,
	currentStreakDays: number,
	longestStreakDays: number,
	today = todayInSaoPaulo(),
): { currentStreakDays: number; longestStreakDays: number } {
	let current: number;
	if (!lastPlayedOn) {
		current = 1;
	} else if (lastPlayedOn === today) {
		current = Math.max(1, currentStreakDays);
	} else if (lastPlayedOn === previousDay(today)) {
		current = currentStreakDays + 1;
	} else {
		current = 1;
	}
	return {
		currentStreakDays: current,
		longestStreakDays: Math.max(current, longestStreakDays),
	};
}
