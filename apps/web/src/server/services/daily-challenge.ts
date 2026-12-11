import "server-only";

import {
	createGameSessionTx,
	type DbContext,
	ensureDailyChallenge,
	ensureDailyChallengeTx,
	type GameSessionDTO,
	getDailyChallengeByDate,
	getDailyChallengeByIdTx,
	getDailyLeaderboard,
	getSessionTotalTimeMsTx,
	getUserDailyResult,
	insertDailyChallengeResultTx,
	type Transaction,
	withDbContext,
} from "@gauss/db";

import { db } from "../db";
import {
	ConflictError,
	ForbiddenError,
	NotFoundError,
	ValidationError,
} from "../errors";
import { ensurePlayerInitialized } from "./onboarding";
import { todayInSaoPaulo } from "./shared";

function dailySeedForDate(date: string): number {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
		throw new ValidationError("Data do desafio inválida.");
	}
	const digits = Number(date.replaceAll("-", ""));
	const seed = (digits * 31 + 7) % 2_147_483_647;
	return seed > 0 ? seed : 1;
}

export async function getOrCreateDailyChallenge(
	_ctx: DbContext,
	input: { date?: string } = {},
) {
	const date = input.date ?? todayInSaoPaulo();
	return ensureDailyChallenge(db, { date, seed: dailySeedForDate(date) });
}

export async function getDailyChallengeOverview(
	ctx: DbContext,
	input: { date?: string } = {},
) {
	const challenge = await getOrCreateDailyChallenge(ctx, input);
	const [result, leaderboard] = await Promise.all([
		getUserDailyResult(db, ctx, { challengeId: challenge.id }),
		getDailyLeaderboard(db, ctx, { challengeId: challenge.id, limit: 20 }),
	]);
	return { challenge, result, leaderboard };
}

export async function startDailyChallenge(ctx: DbContext): Promise<{
	sessionId: string;
	seed: number;
	challengeId: string;
	challengeDate: string;
	sequenceLength: number;
}> {
	const profile = await ensurePlayerInitialized(ctx);
	if (!profile.placementCompletedAt) {
		throw new ForbiddenError("Conclua o nivelamento antes do desafio do dia.");
	}

	const challenge = await getOrCreateDailyChallenge(ctx);
	const existing = await getUserDailyResult(db, ctx, {
		challengeId: challenge.id,
	});
	if (existing) {
		throw new ConflictError("Desafio do dia já concluído.");
	}

	return withDbContext(db, ctx, async (tx) => {
		const session = await createGameSessionTx(tx, ctx, {
			mode: "desafio_do_dia",
			seed: challenge.seed,
			dailyChallengeId: challenge.id,
		});

		return {
			sessionId: session.id,
			seed: session.seed,
			challengeId: challenge.id,
			challengeDate: challenge.challengeDate,
			sequenceLength: challenge.sequenceLength,
		};
	});
}

export async function recordDailyChallengeResultTx(
	tx: Transaction,
	ctx: DbContext,
	session: GameSessionDTO,
): Promise<boolean> {
	if (!session.dailyChallengeId) {
		throw new NotFoundError("Sessão sem desafio do dia associado.");
	}
	const totalTimeMs = await getSessionTotalTimeMsTx(tx, ctx, {
		sessionId: session.id,
	});
	return insertDailyChallengeResultTx(tx, ctx, {
		dailyChallengeId: session.dailyChallengeId,
		gameSessionId: session.id,
		score: session.score,
		correctCount: session.correctCount,
		totalCount: session.totalCount,
		totalTimeMs,
	});
}

export async function getDailyChallengeForCron(input: { date?: string } = {}) {
	const date = input.date ?? todayInSaoPaulo();
	const seed = dailySeedForDate(date);
	return withDbContext(db, { role: "admin" }, async (tx) => {
		return ensureDailyChallengeTx(tx, { date, seed });
	});
}

export async function getDailyChallengeForDate(
	ctx: DbContext,
	input: { date?: string } = {},
) {
	const date = input.date ?? todayInSaoPaulo();
	return getDailyChallengeByDate(db, ctx, { date });
}

export async function getDailyChallengeById(
	ctx: DbContext,
	input: { challengeId: string },
) {
	return withDbContext(db, ctx, async (tx) => {
		return getDailyChallengeByIdTx(tx, input);
	});
}
