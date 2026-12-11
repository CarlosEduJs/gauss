import "server-only";

import {
	type CursorPageInput,
	countDuelParticipantsTx,
	createDuelTx,
	createGameSessionTx,
	type DbContext,
	getDuel,
	getDuelForJoinTx,
	getDuelParticipantTx,
	getDuelRowTx,
	insertDuelParticipantTx,
	listDuelParticipants,
	listUserDuels,
	updateDuelStatusTx,
	withDbContext,
} from "@gauss/db";

import { db } from "../db";
import { ConflictError, ForbiddenError, NotFoundError } from "../errors";
import { ensurePlayerInitialized } from "./onboarding";
import { randomSeed } from "./shared";

export async function listDuels(ctx: DbContext, input: CursorPageInput = {}) {
	return listUserDuels(db, ctx, input);
}

export async function createDuel(
	ctx: DbContext,
	input: { questionCount?: number } = {},
) {
	const profile = await ensurePlayerInitialized(ctx);
	if (!profile.placementCompletedAt) {
		throw new ForbiddenError("Conclua o nivelamento antes de criar duelos.");
	}

	const questionCount = Math.min(
		50,
		Math.max(1, Math.trunc(input.questionCount ?? 10)),
	);

	const created = await withDbContext(db, ctx, async (tx) => {
		const duelRow = await createDuelTx(tx, ctx, {
			seed: randomSeed(),
			questionCount,
		});
		const session = await createGameSessionTx(tx, ctx, {
			mode: "duelo",
			seed: duelRow.seed,
			duelId: duelRow.id,
		});
		await insertDuelParticipantTx(tx, ctx, {
			duelId: duelRow.id,
			gameSessionId: session.id,
		});
		return { duelId: duelRow.id, sessionId: session.id };
	});

	const duel = await getDuel(db, ctx, { duelId: created.duelId });
	return { ...created, duel };
}

export async function joinDuel(
	ctx: DbContext,
	input: { duelId: string },
): Promise<{
	duelId: string;
	sessionId: string;
	alreadyJoined: boolean;
}> {
	return withDbContext(db, ctx, async (tx) => {
		const duelRow = await getDuelForJoinTx(tx, ctx, {
			duelId: input.duelId,
		});
		if (!duelRow) {
			throw new NotFoundError("Duelo não encontrado.");
		}

		const existing = await getDuelParticipantTx(tx, ctx, {
			duelId: duelRow.id,
		});
		if (existing) {
			return {
				duelId: duelRow.id,
				sessionId: existing.gameSessionId,
				alreadyJoined: true,
			};
		}

		if (duelRow.status !== "pending") {
			throw new ConflictError("Duelo não está aceitando participantes.");
		}

		const session = await createGameSessionTx(tx, ctx, {
			mode: "duelo",
			seed: duelRow.seed,
			duelId: duelRow.id,
		});
		await insertDuelParticipantTx(tx, ctx, {
			duelId: duelRow.id,
			gameSessionId: session.id,
		});

		return {
			duelId: duelRow.id,
			sessionId: session.id,
			alreadyJoined: false,
		};
	});
}

export async function startDuel(ctx: DbContext, input: { duelId: string }) {
	const userId = ctx.userId;
	if (!userId) {
		throw new ForbiddenError();
	}

	const duelRow = await withDbContext(db, ctx, async (tx) => {
		const row = await getDuelRowTx(tx, ctx, { duelId: input.duelId });
		if (!row) {
			throw new NotFoundError("Duelo não encontrado.");
		}
		if (row.hostId !== userId) {
			throw new ForbiddenError("Apenas o anfitrião pode iniciar o duelo.");
		}
		if (row.status === "active") {
			return row;
		}
		if (row.status !== "pending") {
			throw new ConflictError("Duelo não pode ser iniciado.");
		}

		const participants = await countDuelParticipantsTx(tx, {
			duelId: row.id,
		});
		if (participants < 2) {
			throw new ConflictError("Aguarde outro participante entrar no duelo.");
		}

		return updateDuelStatusTx(tx, ctx, {
			duelId: row.id,
			status: "active",
			startedAt: new Date(),
		});
	});

	const duel = await getDuel(db, ctx, { duelId: duelRow.id });
	return { duel };
}

export async function getDuelState(ctx: DbContext, input: { duelId: string }) {
	const [duel, participants] = await Promise.all([
		getDuel(db, ctx, { duelId: input.duelId }),
		listDuelParticipants(db, ctx, { duelId: input.duelId }),
	]);

	if (!duel) {
		throw new NotFoundError("Duelo não encontrado.");
	}

	const ranked = [...participants]
		.sort((a, b) => {
			if (b.score !== a.score) {
				return b.score - a.score;
			}
			if (a.totalTimeMs !== b.totalTimeMs) {
				return a.totalTimeMs - b.totalTimeMs;
			}
			return a.userId.localeCompare(b.userId);
		})
		.map((participant, index) => ({
			...participant,
			rank: participant.rank ?? index + 1,
		}));

	const me = ranked.find((participant) => participant.userId === ctx.userId);

	return {
		duel,
		participants: ranked,
		viewer: {
			isHost: duel.hostId === ctx.userId,
			sessionId: me?.gameSessionId ?? null,
		},
	};
}
