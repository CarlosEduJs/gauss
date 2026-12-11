import "server-only";

import {
	type CursorPageInput,
	createGameSessionTx,
	type DbContext,
	finishGameSessionTx,
	getGameSessionTx,
	getNextTrackStep,
	getTrackByIdTx,
	getTrackStepByIdTx,
	getTrackWithProgress,
	getUserTrackProgressTx,
	listPublishedTracks,
	listUserTrackProgress,
	type OffsetPageInput,
	playerProfile,
	recordRewardTransactionTx,
	setPendingExerciseTx,
	upsertUserTrackProgressTx,
	withDbContext,
} from "@gauss/db";
import { eq } from "drizzle-orm";

import { db } from "../db";
import {
	ConflictError,
	ForbiddenError,
	NotFoundError,
	ValidationError,
} from "../errors";
import { awardAchievementsAndCosmeticsTx } from "./achievements";
import { SPARKS_RULES, XP_RULES } from "./gamification";
import { ensurePlayerInitialized } from "./onboarding";
import { randomSeed, readPendingSession } from "./shared";

export async function listTracks(ctx: DbContext, input: OffsetPageInput = {}) {
	return listPublishedTracks(db, ctx, input);
}

export async function getTrack(ctx: DbContext, input: { slug: string }) {
	return getTrackWithProgress(db, ctx, input);
}

export async function getNextStep(ctx: DbContext, input: { trackId: string }) {
	return getNextTrackStep(db, ctx, input);
}

export async function listTrackProgress(
	ctx: DbContext,
	input: CursorPageInput = {},
) {
	return listUserTrackProgress(db, ctx, input);
}

export async function startTrackStep(
	ctx: DbContext,
	input: { trackId: string; stepId: string },
): Promise<{
	sessionId: string;
	trackId: string;
	stepId: string;
	stepIndex: number;
	targetLevel: string;
}> {
	await ensurePlayerInitialized(ctx);
	return withDbContext(db, ctx, async (tx) => {
		const [step, track] = await Promise.all([
			getTrackStepByIdTx(tx, { stepId: input.stepId }),
			getTrackByIdTx(tx, { trackId: input.trackId }),
		]);

		if (!step || !track || step.trackId !== track.id) {
			throw new NotFoundError("Passo da trilha não encontrado.");
		}
		if (step.kind === "explicacao") {
			throw new ValidationError("Passo de explicação não gera sessão.");
		}

		const progress = await getUserTrackProgressTx(tx, ctx, {
			trackId: track.id,
		});
		const currentStepIndex = progress?.currentStepIndex ?? 0;
		if (step.stepIndex > currentStepIndex) {
			throw new ForbiddenError("Passo ainda bloqueado.");
		}

		const session = await createGameSessionTx(tx, ctx, {
			mode: "trilha",
			seed: randomSeed(),
		});

		await setPendingExerciseTx(tx, ctx, {
			sessionId: session.id,
			pendingExercise: {
				track: { trackId: track.id, stepId: step.id },
			},
		});

		return {
			sessionId: session.id,
			trackId: track.id,
			stepId: step.id,
			stepIndex: step.stepIndex,
			targetLevel: step.targetLevel,
		};
	});
}

export async function completeTrackStep(
	ctx: DbContext,
	input: { sessionId: string },
): Promise<{
	passed: boolean;
	accuracy: number;
	currentStepIndex: number;
	completedAt: Date | null;
	unlockedAchievements: string[];
}> {
	return withDbContext(db, ctx, async (tx) => {
		const session = await getGameSessionTx(tx, ctx, {
			sessionId: input.sessionId,
		});
		if (!session) {
			throw new NotFoundError("Sessão da trilha não encontrada.");
		}
		if (session.mode !== "trilha") {
			throw new ValidationError("Sessão não é de trilha.");
		}
		if (session.status !== "active") {
			throw new ConflictError("Sessão da trilha já finalizada.");
		}

		const pending = readPendingSession(session.pendingExercise);
		if (!pending?.track) {
			throw new ConflictError("Contexto da trilha não encontrado.");
		}

		const [step, track] = await Promise.all([
			getTrackStepByIdTx(tx, { stepId: pending.track.stepId }),
			getTrackByIdTx(tx, { trackId: pending.track.trackId }),
		]);
		if (!step || !track || step.trackId !== track.id) {
			throw new NotFoundError("Passo da trilha não encontrado.");
		}

		const progress = await getUserTrackProgressTx(tx, ctx, {
			trackId: track.id,
		});
		const currentStepIndex = progress?.currentStepIndex ?? 0;
		const accuracy =
			session.totalCount === 0 ? 0 : session.correctCount / session.totalCount;
		const minAccuracy =
			typeof step.config.minAccuracy === "number"
				? step.config.minAccuracy
				: 0.8;
		const passed = accuracy >= minAccuracy;

		let nextStepIndex = currentStepIndex;
		let completedAt: Date | null = progress?.completedAt ?? null;
		let justCompletedTrack = false;

		if (passed) {
			nextStepIndex = Math.max(currentStepIndex, step.stepIndex + 1);
			const nextCompletedAt =
				nextStepIndex >= track.stepCount ? new Date() : completedAt;
			justCompletedTrack = !completedAt && nextCompletedAt !== null;
			completedAt = nextCompletedAt;
			await upsertUserTrackProgressTx(tx, ctx, {
				trackId: track.id,
				currentStepIndex: nextStepIndex,
				completedAt,
			});
		}

		await finishGameSessionTx(tx, ctx, { sessionId: session.id });

		let xpGained = 0;
		let sparksGained = 0;
		if (justCompletedTrack) {
			const xpRecorded = await recordRewardTransactionTx(tx, ctx, {
				currency: "xp",
				amount: XP_RULES.trackComplete,
				reason: "track_complete",
				referenceId: `track:${track.id}`,
				metadata: { trackId: track.id, slug: track.slug },
			});
			if (xpRecorded) {
				xpGained += XP_RULES.trackComplete;
			}
			const sparksRecorded = await recordRewardTransactionTx(tx, ctx, {
				currency: "sparks",
				amount: SPARKS_RULES.trackComplete,
				reason: "track_complete",
				referenceId: `track:${track.id}`,
				metadata: { trackId: track.id, slug: track.slug },
			});
			if (sparksRecorded) {
				sparksGained += SPARKS_RULES.trackComplete;
			}
		}

		const [profileRow] = await tx
			.select({
				currentStreakDays: playerProfile.currentStreakDays,
				league: playerProfile.league,
				placementCompletedAt: playerProfile.placementCompletedAt,
			})
			.from(playerProfile)
			.where(eq(playerProfile.userId, ctx.userId ?? ""))
			.limit(1);

		if (!profileRow) {
			throw new NotFoundError("Perfil não encontrado.");
		}

		const achievementResult = await awardAchievementsAndCosmeticsTx(tx, ctx, {
			placementCompletedAt: profileRow.placementCompletedAt,
			currentStreakDays: profileRow.currentStreakDays,
			league: profileRow.league,
		});
		sparksGained += achievementResult.sparksGained;

		return {
			passed,
			accuracy,
			currentStepIndex: nextStepIndex,
			completedAt,
			xpGained,
			sparksGained,
			unlockedItems: achievementResult.unlockedItems,
			unlockedAchievements: achievementResult.unlockedAchievements,
		};
	});
}
