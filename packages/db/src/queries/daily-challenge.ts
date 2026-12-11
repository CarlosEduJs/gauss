import { and, eq, lte, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import { dailyChallenge, dailyChallengeResult } from "../schema";
import {
	clampRankingPagination,
	type OffsetPageInput,
	resolveUserContext,
	rowsFromExecute,
} from "./shared";

export interface DailyChallengeDTO {
	id: string;
	challengeDate: string;
	seed: number;
	sequenceLength: number;
	config: Record<string, unknown>;
}

export interface UserDailyResultDTO {
	dailyChallengeId: string;
	userId: string;
	gameSessionId: string;
	score: number;
	correctCount: number;
	totalCount: number;
	totalTimeMs: number;
	completedAt: Date;
}

export interface DailyLeaderboardEntryDTO {
	rank: number;
	userId: string;
	name: string;
	handle: string | null;
	score: number;
	correctCount: number;
	totalCount: number;
	totalTimeMs: number;
}

export interface GetDailyLeaderboardInput extends OffsetPageInput {
	challengeId: string;
}

export async function getDailyChallengeByDate(
	db: Database,
	ctx: DbContext,
	input: { date: string },
): Promise<DailyChallengeDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [row] = await tx
			.select()
			.from(dailyChallenge)
			.where(
				and(
					eq(dailyChallenge.challengeDate, input.date),
					lte(dailyChallenge.challengeDate, sql`CURRENT_DATE`),
				),
			)
			.limit(1);

		if (!row) {
			return null;
		}

		return {
			id: row.id,
			challengeDate: row.challengeDate,
			seed: row.seed,
			sequenceLength: row.sequenceLength,
			config: row.config,
		};
	});
}

export async function getUserDailyResult(
	db: Database,
	ctx: DbContext,
	input: { challengeId: string },
): Promise<UserDailyResultDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [row] = await tx
			.select()
			.from(dailyChallengeResult)
			.where(
				and(
					eq(dailyChallengeResult.dailyChallengeId, input.challengeId),
					eq(dailyChallengeResult.userId, safeCtx.userId),
				),
			)
			.limit(1);

		return row ?? null;
	});
}

/**
 * @requires-rls-view Ranking cross-user: a policy atual de `daily_challenge_result`
 * restringe SELECT ao próprio usuário ou admin. Expor apenas via view/função dedicada.
 */
export async function getDailyLeaderboard(
	db: Database,
	ctx: DbContext,
	input: GetDailyLeaderboardInput,
): Promise<DailyLeaderboardEntryDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const { limit, offset } = clampRankingPagination(input);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.get_daily_leaderboard(${input.challengeId}::uuid, ${limit}, ${offset})`,
		);
		const rows = rowsFromExecute<{
			user_id: string;
			name: string;
			handle: string | null;
			score: number;
			correct_count: number;
			total_count: number;
			total_time_ms: number;
		}>(result);

		return rows.map((row, index) => ({
			rank: offset + index + 1,
			userId: row.user_id,
			name: row.name,
			handle: row.handle,
			score: row.score,
			correctCount: row.correct_count,
			totalCount: row.total_count,
			totalTimeMs: row.total_time_ms,
		}));
	});
}

function toDailyChallengeDTO(
	row: typeof dailyChallenge.$inferSelect,
): DailyChallengeDTO {
	return {
		id: row.id,
		challengeDate: row.challengeDate,
		seed: row.seed,
		sequenceLength: row.sequenceLength,
		config: row.config,
	};
}

export async function ensureDailyChallengeTx(
	tx: Transaction,
	input: { date: string; seed: number; sequenceLength?: number },
): Promise<DailyChallengeDTO> {
	const [existing] = await tx
		.select()
		.from(dailyChallenge)
		.where(eq(dailyChallenge.challengeDate, input.date))
		.limit(1);

	if (existing) {
		return toDailyChallengeDTO(existing);
	}

	const [inserted] = await tx
		.insert(dailyChallenge)
		.values({
			challengeDate: input.date,
			seed: input.seed,
			sequenceLength: input.sequenceLength ?? 10,
			config: {},
		})
		.onConflictDoNothing()
		.returning();

	if (inserted) {
		return toDailyChallengeDTO(inserted);
	}

	const [row] = await tx
		.select()
		.from(dailyChallenge)
		.where(eq(dailyChallenge.challengeDate, input.date))
		.limit(1);

	if (!row) {
		throw new Error("Falha ao garantir o desafio do dia.");
	}
	return toDailyChallengeDTO(row);
}

export async function ensureDailyChallenge(
	db: Database,
	input: { date: string; seed: number; sequenceLength?: number },
): Promise<DailyChallengeDTO> {
	return withDbContext(db, { role: "admin" }, async (tx) => {
		return ensureDailyChallengeTx(tx, input);
	});
}

export async function getDailyChallengeByIdTx(
	tx: Transaction,
	input: { challengeId: string },
): Promise<DailyChallengeDTO | null> {
	const [row] = await tx
		.select()
		.from(dailyChallenge)
		.where(eq(dailyChallenge.id, input.challengeId))
		.limit(1);
	return row ? toDailyChallengeDTO(row) : null;
}

export async function insertDailyChallengeResultTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		dailyChallengeId: string;
		gameSessionId: string;
		score: number;
		correctCount: number;
		totalCount: number;
		totalTimeMs: number;
	},
): Promise<boolean> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.insert(dailyChallengeResult)
		.values({
			dailyChallengeId: input.dailyChallengeId,
			userId: safeCtx.userId,
			gameSessionId: input.gameSessionId,
			score: input.score,
			correctCount: input.correctCount,
			totalCount: input.totalCount,
			totalTimeMs: input.totalTimeMs,
		})
		.onConflictDoNothing()
		.returning({ dailyChallengeId: dailyChallengeResult.dailyChallengeId });
	return Boolean(row);
}
