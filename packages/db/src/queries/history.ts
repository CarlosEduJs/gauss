import { and, desc, eq, gte, lt, lte, or, sql } from "drizzle-orm";

import { type Database, type DbContext, withDbContext } from "../index";
import { exerciseAttempt, skillState } from "../schema";
import {
	type CursorPageInput,
	type CursorPageOutput,
	clampCursorLimit,
	decodeTimeCursor,
	encodeTimeCursor,
	resolveUserContext,
} from "./shared";

export interface ExerciseAttemptHistoryDTO {
	id: string;
	gameSessionId: string;
	exerciseId: string;
	generatorId: string;
	skillId: string;
	challengeType: string;
	level: string;
	difficultyScore: number;
	correct: boolean;
	performance: number;
	estimationAccuracy: number | null;
	timeMs: number;
	points: number;
	createdAt: Date;
}

export interface SkillReportDTO {
	skillId: string;
	rating: number;
	mastery: number;
	attempts: number;
	correctCount: number;
	accuracy: number;
	streak: number;
	avgTimeMs: number;
	weakSpot: boolean;
	recentAttempts: ExerciseAttemptHistoryDTO[];
}

export interface SkillAccuracyDTO {
	skillId: string;
	attempts: number;
	correctCount: number;
	accuracy: number;
	avgTimeMs: number;
}

export interface ProgressBucketDTO {
	bucket: string;
	attempts: number;
	correctCount: number;
	accuracy: number;
	totalPoints: number;
}

export interface ListExerciseAttemptsInput extends CursorPageInput {
	skillId?: string;
	generatorId?: string;
}

export interface DateRangeInput {
	from?: Date;
	to?: Date;
}

export interface GetProgressOverTimeInput extends DateRangeInput {
	skillId?: string;
	bucket?: "day" | "week";
}

export async function listExerciseAttempts(
	db: Database,
	ctx: DbContext,
	input: ListExerciseAttemptsInput = {},
): Promise<CursorPageOutput<ExerciseAttemptHistoryDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const cursorFilter = cursor
			? or(
					lt(exerciseAttempt.createdAt, cursor.ts),
					and(
						eq(exerciseAttempt.createdAt, cursor.ts),
						lt(exerciseAttempt.id, cursor.id),
					),
				)
			: undefined;

		const rows = await tx
			.select({
				id: exerciseAttempt.id,
				gameSessionId: exerciseAttempt.gameSessionId,
				exerciseId: exerciseAttempt.exerciseId,
				generatorId: exerciseAttempt.generatorId,
				skillId: exerciseAttempt.skillId,
				challengeType: exerciseAttempt.challengeType,
				level: exerciseAttempt.level,
				difficultyScore: exerciseAttempt.difficultyScore,
				correct: exerciseAttempt.correct,
				performance: exerciseAttempt.performance,
				estimationAccuracy: exerciseAttempt.estimationAccuracy,
				timeMs: exerciseAttempt.timeMs,
				points: exerciseAttempt.points,
				createdAt: exerciseAttempt.createdAt,
			})
			.from(exerciseAttempt)
			.where(
				and(
					eq(exerciseAttempt.userId, safeCtx.userId),
					input.skillId
						? eq(exerciseAttempt.skillId, input.skillId)
						: undefined,
					input.generatorId
						? eq(exerciseAttempt.generatorId, input.generatorId)
						: undefined,
					cursorFilter,
				),
			)
			.orderBy(desc(exerciseAttempt.createdAt), desc(exerciseAttempt.id))
			.limit(limit + 1);

		const hasMore = rows.length > limit;
		const items = hasMore ? rows.slice(0, limit) : rows;
		const last = items[items.length - 1];

		return {
			items,
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.createdAt, last.id) : null,
		};
	});
}

export async function getSkillReport(
	db: Database,
	ctx: DbContext,
	input: { skillId: string },
): Promise<SkillReportDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [state] = await tx
			.select()
			.from(skillState)
			.where(
				and(
					eq(skillState.userId, safeCtx.userId),
					eq(skillState.skillId, input.skillId),
				),
			)
			.limit(1);

		if (!state) {
			return null;
		}

		const recentAttempts = await tx
			.select({
				id: exerciseAttempt.id,
				gameSessionId: exerciseAttempt.gameSessionId,
				exerciseId: exerciseAttempt.exerciseId,
				generatorId: exerciseAttempt.generatorId,
				skillId: exerciseAttempt.skillId,
				challengeType: exerciseAttempt.challengeType,
				level: exerciseAttempt.level,
				difficultyScore: exerciseAttempt.difficultyScore,
				correct: exerciseAttempt.correct,
				performance: exerciseAttempt.performance,
				estimationAccuracy: exerciseAttempt.estimationAccuracy,
				timeMs: exerciseAttempt.timeMs,
				points: exerciseAttempt.points,
				createdAt: exerciseAttempt.createdAt,
			})
			.from(exerciseAttempt)
			.where(
				and(
					eq(exerciseAttempt.userId, safeCtx.userId),
					eq(exerciseAttempt.skillId, input.skillId),
				),
			)
			.orderBy(desc(exerciseAttempt.createdAt), desc(exerciseAttempt.id))
			.limit(10);

		return {
			skillId: state.skillId,
			rating: state.rating,
			mastery: state.mastery,
			attempts: state.attempts,
			correctCount: state.correctCount,
			accuracy: state.attempts > 0 ? state.correctCount / state.attempts : 0,
			streak: state.streak,
			avgTimeMs: state.avgTimeMs,
			weakSpot: state.weakSpot,
			recentAttempts,
		};
	});
}

export async function getAccuracyBySkill(
	db: Database,
	ctx: DbContext,
	input: DateRangeInput = {},
): Promise<SkillAccuracyDTO[]> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const attemptsExpr = sql<number>`count(*)::int`;
		const correctExpr = sql<number>`coalesce(sum(case when ${exerciseAttempt.correct} then 1 else 0 end), 0)::int`;
		const avgTimeExpr = sql<number>`coalesce(avg(${exerciseAttempt.timeMs}), 0)::real`;

		const rows = await tx
			.select({
				skillId: exerciseAttempt.skillId,
				attempts: attemptsExpr,
				correctCount: correctExpr,
				avgTimeMs: avgTimeExpr,
			})
			.from(exerciseAttempt)
			.where(
				and(
					eq(exerciseAttempt.userId, safeCtx.userId),
					input.from ? gte(exerciseAttempt.createdAt, input.from) : undefined,
					input.to ? lte(exerciseAttempt.createdAt, input.to) : undefined,
				),
			)
			.groupBy(exerciseAttempt.skillId);

		return rows.map((row) => ({
			...row,
			accuracy: row.attempts > 0 ? row.correctCount / row.attempts : 0,
		}));
	});
}

export async function getProgressOverTime(
	db: Database,
	ctx: DbContext,
	input: GetProgressOverTimeInput = {},
): Promise<ProgressBucketDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const bucketUnit = input.bucket === "week" ? "week" : "day";

	return withDbContext(db, safeCtx, async (tx) => {
		const bucketExpr = sql<string>`to_char(date_trunc(${sql.raw(`'${bucketUnit}'`)}, ${exerciseAttempt.createdAt}), 'YYYY-MM-DD')`;
		const attemptsExpr = sql<number>`count(*)::int`;
		const correctExpr = sql<number>`coalesce(sum(case when ${exerciseAttempt.correct} then 1 else 0 end), 0)::int`;
		const pointsExpr = sql<number>`coalesce(sum(${exerciseAttempt.points}), 0)::int`;

		const rows = await tx
			.select({
				bucket: bucketExpr,
				attempts: attemptsExpr,
				correctCount: correctExpr,
				totalPoints: pointsExpr,
			})
			.from(exerciseAttempt)
			.where(
				and(
					eq(exerciseAttempt.userId, safeCtx.userId),
					input.skillId
						? eq(exerciseAttempt.skillId, input.skillId)
						: undefined,
					input.from ? gte(exerciseAttempt.createdAt, input.from) : undefined,
					input.to ? lte(exerciseAttempt.createdAt, input.to) : undefined,
				),
			)
			.groupBy(bucketExpr)
			.orderBy(bucketExpr);

		return rows.map((row) => ({
			...row,
			accuracy: row.attempts > 0 ? row.correctCount / row.attempts : 0,
		}));
	});
}
