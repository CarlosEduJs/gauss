import "server-only";

import {
	type DateRangeInput,
	type DbContext,
	type GetProgressOverTimeInput,
	getAccuracyBySkill,
	getProgressOverTime,
	getSkillReport,
	type ListExerciseAttemptsInput,
	listExerciseAttempts,
} from "@gauss/db";

import { db } from "../db";

export async function getExerciseHistory(
	ctx: DbContext,
	input: ListExerciseAttemptsInput = {},
) {
	return listExerciseAttempts(db, ctx, input);
}

export async function getSkillHistory(
	ctx: DbContext,
	input: { skillId: string },
) {
	return getSkillReport(db, ctx, input);
}

export async function getSkillAccuracy(
	ctx: DbContext,
	input: DateRangeInput = {},
) {
	return getAccuracyBySkill(db, ctx, input);
}

export async function getProgressHistory(
	ctx: DbContext,
	input: GetProgressOverTimeInput = {},
) {
	return getProgressOverTime(db, ctx, input);
}
