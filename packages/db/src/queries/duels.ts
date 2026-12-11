import { and, asc, desc, eq, lt, or, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import { duel, duelParticipant, gameSession, user } from "../schema";
import {
	type CursorPageInput,
	type CursorPageOutput,
	clampCursorLimit,
	clampRankingPagination,
	decodeTimeCursor,
	encodeTimeCursor,
	type OffsetPageInput,
	resolveUserContext,
	rowsFromExecute,
} from "./shared";

export type DuelStatus = "pending" | "active" | "finished" | "cancelled";

export interface DuelDTO {
	id: string;
	seed: number;
	hostId: string;
	hostName: string;
	questionCount: number;
	status: DuelStatus;
	startedAt: Date | null;
	finishedAt: Date | null;
	createdAt: Date;
}

export interface DuelParticipantDTO {
	duelId: string;
	userId: string;
	name: string;
	handle: string | null;
	gameSessionId: string;
	sessionStatus: "active" | "finished" | "abandoned";
	score: number;
	correctCount: number;
	totalTimeMs: number;
	rank: number | null;
	joinedAt: Date;
}

export interface DuelLeaderboardEntryDTO {
	rank: number;
	userId: string;
	name: string;
	handle: string | null;
	score: number;
	correctCount: number;
	totalTimeMs: number;
}

export interface ListUserDuelsInput extends CursorPageInput {
	status?: DuelStatus;
}

export interface GetDuelLeaderboardInput extends OffsetPageInput {
	duelId: string;
}

export async function getDuel(
	db: Database,
	ctx: DbContext,
	input: { duelId: string },
): Promise<DuelDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [row] = await tx
			.select({
				id: duel.id,
				seed: duel.seed,
				hostId: duel.hostId,
				hostName: user.name,
				questionCount: duel.questionCount,
				status: duel.status,
				startedAt: duel.startedAt,
				finishedAt: duel.finishedAt,
				createdAt: duel.createdAt,
			})
			.from(duel)
			.innerJoin(user, eq(user.id, duel.hostId))
			.where(eq(duel.id, input.duelId))
			.limit(1);

		return row ?? null;
	});
}

export async function listUserDuels(
	db: Database,
	ctx: DbContext,
	input: ListUserDuelsInput = {},
): Promise<CursorPageOutput<DuelDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const participationFilter = or(
			eq(duel.hostId, safeCtx.userId),
			eq(duelParticipant.userId, safeCtx.userId),
		);
		const statusFilter = input.status
			? eq(duel.status, input.status)
			: undefined;
		const cursorFilter = cursor
			? or(
					lt(duel.createdAt, cursor.ts),
					and(eq(duel.createdAt, cursor.ts), lt(duel.id, cursor.id)),
				)
			: undefined;

		const rows = await tx
			.selectDistinct({
				id: duel.id,
				seed: duel.seed,
				hostId: duel.hostId,
				hostName: user.name,
				questionCount: duel.questionCount,
				status: duel.status,
				startedAt: duel.startedAt,
				finishedAt: duel.finishedAt,
				createdAt: duel.createdAt,
			})
			.from(duel)
			.innerJoin(user, eq(user.id, duel.hostId))
			.leftJoin(duelParticipant, eq(duelParticipant.duelId, duel.id))
			.where(and(participationFilter, statusFilter, cursorFilter))
			.orderBy(desc(duel.createdAt), desc(duel.id))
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

export async function listDuelParticipants(
	db: Database,
	ctx: DbContext,
	input: { duelId: string },
): Promise<DuelParticipantDTO[]> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		return tx
			.select({
				duelId: duelParticipant.duelId,
				userId: duelParticipant.userId,
				name: user.name,
				handle: user.handle,
				gameSessionId: duelParticipant.gameSessionId,
				sessionStatus: gameSession.status,
				score: duelParticipant.score,
				correctCount: duelParticipant.correctCount,
				totalTimeMs: duelParticipant.totalTimeMs,
				rank: duelParticipant.rank,
				joinedAt: duelParticipant.joinedAt,
			})
			.from(duelParticipant)
			.innerJoin(user, eq(user.id, duelParticipant.userId))
			.innerJoin(gameSession, eq(gameSession.id, duelParticipant.gameSessionId))
			.where(eq(duelParticipant.duelId, input.duelId))
			.orderBy(asc(duelParticipant.joinedAt));
	});
}

export async function getDuelLeaderboard(
	db: Database,
	ctx: DbContext,
	input: GetDuelLeaderboardInput,
): Promise<DuelLeaderboardEntryDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const { limit, offset } = clampRankingPagination(input);

	return withDbContext(db, safeCtx, async (tx) => {
		const rows = await tx
			.select({
				userId: duelParticipant.userId,
				name: user.name,
				handle: user.handle,
				score: duelParticipant.score,
				correctCount: duelParticipant.correctCount,
				totalTimeMs: duelParticipant.totalTimeMs,
			})
			.from(duelParticipant)
			.innerJoin(user, eq(user.id, duelParticipant.userId))
			.where(eq(duelParticipant.duelId, input.duelId))
			.orderBy(
				desc(duelParticipant.score),
				asc(duelParticipant.totalTimeMs),
				asc(duelParticipant.userId),
			)
			.limit(limit)
			.offset(offset);

		return rows.map((row, index) => ({
			rank: offset + index + 1,
			...row,
		}));
	});
}

export interface DuelRow {
	id: string;
	seed: number;
	hostId: string;
	questionCount: number;
	status: DuelStatus;
	startedAt: Date | null;
	finishedAt: Date | null;
	createdAt: Date;
}

function toDuelRow(row: typeof duel.$inferSelect): DuelRow {
	return {
		id: row.id,
		seed: row.seed,
		hostId: row.hostId,
		questionCount: row.questionCount,
		status: row.status,
		startedAt: row.startedAt,
		finishedAt: row.finishedAt,
		createdAt: row.createdAt,
	};
}

export async function createDuelTx(
	tx: Transaction,
	ctx: DbContext,
	input: { seed: number; questionCount: number },
): Promise<DuelRow> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.insert(duel)
		.values({
			seed: input.seed,
			hostId: safeCtx.userId,
			questionCount: input.questionCount,
		})
		.returning();

	if (!row) {
		throw new Error("Falha ao criar duelo.");
	}
	return toDuelRow(row);
}

export async function getDuelForJoinTx(
	tx: Transaction,
	ctx: DbContext,
	input: { duelId: string },
): Promise<DuelRow | null> {
	resolveUserContext(ctx);
	const result = await tx.execute(
		sql`select * from app_private.get_duel_for_join(${input.duelId}::uuid)`,
	);
	const [row] = rowsFromExecute<{
		id: string;
		seed: number;
		host_id: string;
		question_count: number;
		status: DuelStatus;
		started_at: Date | null;
		finished_at: Date | null;
		created_at: Date;
	}>(result);

	if (!row) {
		return null;
	}

	return {
		id: row.id,
		seed: row.seed,
		hostId: row.host_id,
		questionCount: row.question_count,
		status: row.status,
		startedAt: row.started_at,
		finishedAt: row.finished_at,
		createdAt: row.created_at,
	};
}

export async function getDuelRowTx(
	tx: Transaction,
	ctx: DbContext,
	input: { duelId: string },
): Promise<DuelRow | null> {
	resolveUserContext(ctx);
	const [row] = await tx
		.select()
		.from(duel)
		.where(eq(duel.id, input.duelId))
		.limit(1);
	return row ? toDuelRow(row) : null;
}

export async function getDuelParticipantTx(
	tx: Transaction,
	ctx: DbContext,
	input: { duelId: string },
): Promise<{ gameSessionId: string } | null> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({ gameSessionId: duelParticipant.gameSessionId })
		.from(duelParticipant)
		.where(
			and(
				eq(duelParticipant.duelId, input.duelId),
				eq(duelParticipant.userId, safeCtx.userId),
			),
		)
		.limit(1);
	return row ?? null;
}

export async function insertDuelParticipantTx(
	tx: Transaction,
	ctx: DbContext,
	input: { duelId: string; gameSessionId: string },
): Promise<void> {
	const safeCtx = resolveUserContext(ctx);
	await tx
		.insert(duelParticipant)
		.values({
			duelId: input.duelId,
			userId: safeCtx.userId,
			gameSessionId: input.gameSessionId,
		})
		.onConflictDoNothing();
}

export async function updateDuelStatusTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		duelId: string;
		status: DuelStatus;
		startedAt?: Date | null;
		finishedAt?: Date | null;
	},
): Promise<DuelRow> {
	resolveUserContext(ctx);
	const [row] = await tx
		.update(duel)
		.set({
			status: input.status,
			...(input.startedAt !== undefined ? { startedAt: input.startedAt } : {}),
			...(input.finishedAt !== undefined
				? { finishedAt: input.finishedAt }
				: {}),
		})
		.where(eq(duel.id, input.duelId))
		.returning();

	if (!row) {
		throw new Error("Falha ao atualizar duelo.");
	}
	return toDuelRow(row);
}

export async function countDuelParticipantsTx(
	tx: Transaction,
	input: { duelId: string },
): Promise<number> {
	const [row] = await tx
		.select({ value: sql<number>`count(*)::int` })
		.from(duelParticipant)
		.where(eq(duelParticipant.duelId, input.duelId));
	return row?.value ?? 0;
}

export async function addDuelParticipantProgressTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		duelId: string;
		scoreDelta: number;
		correctDelta: number;
		timeMs: number;
	},
): Promise<void> {
	resolveUserContext(ctx);
	await tx.execute(
		sql`select app_private.add_duel_participant_progress(${input.duelId}::uuid, ${input.scoreDelta}, ${input.correctDelta}, ${input.timeMs})`,
	);
}

export async function finalizeDuelTx(
	tx: Transaction,
	ctx: DbContext,
	input: { duelId: string },
): Promise<boolean> {
	resolveUserContext(ctx);
	const result = await tx.execute(
		sql`select app_private.finalize_duel(${input.duelId}::uuid) as finalized`,
	);
	const [row] = rowsFromExecute<{ finalized: boolean }>(result);
	return row?.finalized ?? false;
}
