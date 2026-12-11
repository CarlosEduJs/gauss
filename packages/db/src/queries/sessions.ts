import { and, desc, eq, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import { exerciseAttempt, gameSession } from "../schema";
import { resolveUserContext } from "./shared";

export type GameMode =
	| "placement"
	| "trilha"
	| "treino"
	| "desafio_do_dia"
	| "duelo"
	| "sala";

export type GameStatus = "active" | "finished" | "abandoned";

export interface GameSessionDTO {
	id: string;
	userId: string;
	mode: GameMode;
	seed: number;
	studyGroupId: string | null;
	dailyChallengeId: string | null;
	duelId: string | null;
	status: GameStatus;
	score: number;
	correctCount: number;
	totalCount: number;
	pendingExercise: Record<string, unknown> | null;
	startedAt: Date;
	finishedAt: Date | null;
	createdAt: Date;
}

export interface CreateGameSessionInput {
	mode: GameMode;
	seed: number;
	studyGroupId?: string | null;
	dailyChallengeId?: string | null;
	duelId?: string | null;
}

function toGameSessionDTO(
	row: typeof gameSession.$inferSelect,
): GameSessionDTO {
	return {
		id: row.id,
		userId: row.userId,
		mode: row.mode,
		seed: row.seed,
		studyGroupId: row.studyGroupId,
		dailyChallengeId: row.dailyChallengeId,
		duelId: row.duelId,
		status: row.status,
		score: row.score,
		correctCount: row.correctCount,
		totalCount: row.totalCount,
		pendingExercise: row.pendingExercise ?? null,
		startedAt: row.startedAt,
		finishedAt: row.finishedAt,
		createdAt: row.createdAt,
	};
}

export async function createGameSessionTx(
	tx: Transaction,
	ctx: DbContext,
	input: CreateGameSessionInput,
): Promise<GameSessionDTO> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.insert(gameSession)
		.values({
			userId: safeCtx.userId,
			mode: input.mode,
			seed: input.seed,
			studyGroupId: input.studyGroupId ?? null,
			dailyChallengeId: input.dailyChallengeId ?? null,
			duelId: input.duelId ?? null,
		})
		.returning();

	if (!row) {
		throw new Error("Falha ao criar sessão de jogo.");
	}
	return toGameSessionDTO(row);
}

export async function createGameSession(
	db: Database,
	ctx: DbContext,
	input: CreateGameSessionInput,
): Promise<GameSessionDTO> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		return createGameSessionTx(tx, safeCtx, input);
	});
}

export async function getGameSessionTx(
	tx: Transaction,
	ctx: DbContext,
	input: { sessionId: string },
): Promise<GameSessionDTO | null> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select()
		.from(gameSession)
		.where(
			and(
				eq(gameSession.id, input.sessionId),
				eq(gameSession.userId, safeCtx.userId),
			),
		)
		.limit(1);

	return row ? toGameSessionDTO(row) : null;
}

export async function getGameSession(
	db: Database,
	ctx: DbContext,
	input: { sessionId: string },
): Promise<GameSessionDTO | null> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		return getGameSessionTx(tx, safeCtx, input);
	});
}

export async function getActiveSessionByModeTx(
	tx: Transaction,
	ctx: DbContext,
	input: { mode: GameMode },
): Promise<GameSessionDTO | null> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select()
		.from(gameSession)
		.where(
			and(
				eq(gameSession.userId, safeCtx.userId),
				eq(gameSession.mode, input.mode),
				eq(gameSession.status, "active"),
			),
		)
		.orderBy(desc(gameSession.startedAt))
		.limit(1);

	return row ? toGameSessionDTO(row) : null;
}

export async function setPendingExerciseTx(
	tx: Transaction,
	ctx: DbContext,
	input: { sessionId: string; pendingExercise: Record<string, unknown> },
): Promise<void> {
	const safeCtx = resolveUserContext(ctx);
	await tx
		.update(gameSession)
		.set({ pendingExercise: input.pendingExercise })
		.where(
			and(
				eq(gameSession.id, input.sessionId),
				eq(gameSession.userId, safeCtx.userId),
			),
		);
}

export async function incrementGameSessionProgressTx(
	tx: Transaction,
	ctx: DbContext,
	input: { sessionId: string; points: number; correct: boolean },
): Promise<GameSessionDTO> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.update(gameSession)
		.set({
			score: sql`${gameSession.score} + ${input.points}`,
			correctCount: sql`${gameSession.correctCount} + ${input.correct ? 1 : 0}`,
			totalCount: sql`${gameSession.totalCount} + 1`,
			pendingExercise: null,
		})
		.where(
			and(
				eq(gameSession.id, input.sessionId),
				eq(gameSession.userId, safeCtx.userId),
			),
		)
		.returning();

	if (!row) {
		throw new Error("Falha ao atualizar progresso da sessão.");
	}
	return toGameSessionDTO(row);
}

export async function finishGameSessionTx(
	tx: Transaction,
	ctx: DbContext,
	input: { sessionId: string; status?: "finished" | "abandoned" },
): Promise<GameSessionDTO> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.update(gameSession)
		.set({
			status: input.status ?? "finished",
			finishedAt: new Date(),
			pendingExercise: null,
		})
		.where(
			and(
				eq(gameSession.id, input.sessionId),
				eq(gameSession.userId, safeCtx.userId),
			),
		)
		.returning();

	if (!row) {
		throw new Error("Falha ao finalizar sessão de jogo.");
	}
	return toGameSessionDTO(row);
}

export async function updateGameSessionTotalsTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		sessionId: string;
		score: number;
		correctCount: number;
		totalCount: number;
	},
): Promise<GameSessionDTO> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.update(gameSession)
		.set({
			score: input.score,
			correctCount: input.correctCount,
			totalCount: input.totalCount,
			pendingExercise: null,
		})
		.where(
			and(
				eq(gameSession.id, input.sessionId),
				eq(gameSession.userId, safeCtx.userId),
			),
		)
		.returning();

	if (!row) {
		throw new Error("Falha ao atualizar totais da sessão.");
	}
	return toGameSessionDTO(row);
}

export async function getSessionTotalTimeMsTx(
	tx: Transaction,
	ctx: DbContext,
	input: { sessionId: string },
): Promise<number> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({
			value: sql<number>`coalesce(sum(${exerciseAttempt.timeMs}), 0)::int`,
		})
		.from(exerciseAttempt)
		.where(
			and(
				eq(exerciseAttempt.gameSessionId, input.sessionId),
				eq(exerciseAttempt.userId, safeCtx.userId),
			),
		);
	return row?.value ?? 0;
}
