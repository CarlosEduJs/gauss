import "server-only";

import {
	addDuelParticipantProgressTx,
	createGameSession,
	type DbContext,
	finalizeDuelTx,
	finishGameSessionTx,
	getDailyChallengeByIdTx,
	getDuelRowTx,
	getGameSessionTx,
	getRecentStructureKeysTx,
	getSkillStatesForSelectionTx,
	getTrackByIdTx,
	getTrackStepByIdTx,
	incrementGameSessionProgressTx,
	playerProfile,
	recordAttemptTx,
	recordRewardTransactionTx,
	setPendingExerciseTx,
	updateGeneratorStatTx,
	upsertSkillStateTx,
	withDbContext,
} from "@gauss/db";

import {
	type AnswerValue,
	type ExerciseInstance,
	evaluateAndUpdatePlayer,
	evaluateEstimationAccuracy,
	type GeneratorId,
	generateExercise,
	generateSharedSequenceExercise,
	SKILL_GRAPH,
	type SkillArea,
	type SkillState,
	selectNextExercise,
} from "@gauss/generators";
import { eq, sql } from "drizzle-orm";

import { db } from "../db";
import {
	ConflictError,
	ForbiddenError,
	NotFoundError,
	ValidationError,
} from "../errors";
import { awardAchievementsAndCosmeticsTx } from "./achievements";
import { recordDailyChallengeResultTx } from "./daily-challenge";
import {
	computeExerciseXp,
	recalculatePatentTx,
	SPARKS_RULES,
	XP_RULES,
} from "./gamification";
import { ensurePlayerInitialized } from "./onboarding";
import {
	buildPlayerModel,
	nextStreak,
	type PendingSession,
	type PublicExercise,
	randomSeed,
	readPendingSession,
	todayInSaoPaulo,
	toPublicExercise,
} from "./shared";

function resolveTrackGeneratorIds(
	stepConfig: Record<string, unknown>,
	skillId: string | null,
): GeneratorId[] {
	const configured = Array.isArray(stepConfig.generatorIds)
		? stepConfig.generatorIds.filter(
				(value): value is string => typeof value === "string",
			)
		: [];
	const allowed = skillId
		? (SKILL_GRAPH[skillId as keyof typeof SKILL_GRAPH]?.generators ?? [])
		: [];
	const filtered = configured.filter((id) =>
		allowed.includes(id as GeneratorId),
	) as GeneratorId[];

	if (filtered.length > 0) {
		return filtered;
	}
	return [...allowed];
}

export async function startTrainingSession(ctx: DbContext): Promise<{
	sessionId: string;
	seed: number;
}> {
	const profile = await ensurePlayerInitialized(ctx);
	if (!profile.placementCompletedAt) {
		throw new ForbiddenError("Conclua o nivelamento antes de treinar.");
	}

	const session = await createGameSession(db, ctx, {
		mode: "treino",
		seed: randomSeed(),
	});

	return { sessionId: session.id, seed: session.seed };
}

export async function getNextExerciseForSession(
	ctx: DbContext,
	input: { sessionId: string; focusArea?: SkillArea },
): Promise<PublicExercise> {
	return withDbContext(db, ctx, async (tx) => {
		const session = await getGameSessionTx(tx, ctx, {
			sessionId: input.sessionId,
		});

		if (!session) {
			throw new NotFoundError("Sessão não encontrada.");
		}
		if (session.status !== "active") {
			throw new ConflictError("Sessão não está ativa.");
		}
		if (
			session.mode !== "treino" &&
			session.mode !== "trilha" &&
			session.mode !== "desafio_do_dia" &&
			session.mode !== "duelo"
		) {
			throw new ValidationError("Modo de sessão inválido para exercícios.");
		}

		const pending = readPendingSession(session.pendingExercise);
		if (pending?.exercise) {
			return toPublicExercise(pending.exercise);
		}

		let exercise: ExerciseInstance;
		let track = pending?.track;

		if (session.mode === "trilha") {
			if (!track) {
				throw new ConflictError("Contexto da trilha não encontrado.");
			}
			const [step, trackRow] = await Promise.all([
				getTrackStepByIdTx(tx, { stepId: track.stepId }),
				getTrackByIdTx(tx, { trackId: track.trackId }),
			]);
			if (!step || !trackRow || step.trackId !== trackRow.id) {
				throw new NotFoundError("Passo da trilha não encontrado.");
			}

			const generatorIds = resolveTrackGeneratorIds(
				step.config,
				step.skillId ?? trackRow.skillId,
			);
			if (generatorIds.length === 0) {
				throw new ValidationError("Passo da trilha sem geradores.");
			}

			const recentKeys = await getRecentStructureKeysTx(tx, ctx, {
				limit: 20,
			});
			const sequenceIndex = session.totalCount;
			const generatorId =
				generatorIds[sequenceIndex % generatorIds.length] ?? generatorIds[0];
			if (!generatorId) {
				throw new ValidationError("Gerador do passo não encontrado.");
			}
			exercise = generateExercise(generatorId, step.targetLevel, {
				seed: session.seed,
				sequenceIndex,
				recentKeys,
			});
			track = { trackId: trackRow.id, stepId: step.id };
		} else if (session.mode === "desafio_do_dia" || session.mode === "duelo") {
			let maxExercises: number;
			if (session.mode === "desafio_do_dia") {
				if (!session.dailyChallengeId) {
					throw new NotFoundError("Desafio do dia não encontrado.");
				}
				const challenge = await getDailyChallengeByIdTx(tx, {
					challengeId: session.dailyChallengeId,
				});
				if (!challenge) {
					throw new NotFoundError("Desafio do dia não encontrado.");
				}
				maxExercises = challenge.sequenceLength;
			} else {
				if (!session.duelId) {
					throw new NotFoundError("Duelo não encontrado.");
				}
				const duelRow = await getDuelRowTx(tx, ctx, {
					duelId: session.duelId,
				});
				if (!duelRow) {
					throw new NotFoundError("Duelo não encontrado.");
				}
				maxExercises = duelRow.questionCount;
			}

			if (session.totalCount >= maxExercises) {
				throw new ConflictError("Sequência concluída. Finalize a sessão.");
			}

			exercise = generateSharedSequenceExercise(
				session.seed,
				session.mode,
				session.totalCount,
			);
		} else {
			const states = await getSkillStatesForSelectionTx(tx, ctx);
			const recentKeys = await getRecentStructureKeysTx(tx, ctx, {
				limit: 20,
			});
			const model = buildPlayerModel(
				ctx.userId ?? "",
				states as unknown as SkillState[],
				recentKeys,
				session.totalCount,
			);
			const decision = selectNextExercise(model, {
				seed: session.seed,
				sequenceIndex: session.totalCount,
				focusArea: input.focusArea,
			});
			exercise = decision.exercise;
		}

		const pendingExercise: PendingSession = {
			exercise,
			...(track ? { track } : {}),
		};

		await setPendingExerciseTx(tx, ctx, {
			sessionId: session.id,
			pendingExercise: pendingExercise as unknown as Record<string, unknown>,
		});

		return toPublicExercise(exercise);
	});
}

export async function submitExerciseAnswer(
	ctx: DbContext,
	input: {
		sessionId: string;
		exerciseId: string;
		answer: AnswerValue;
		timeMs: number;
	},
): Promise<{
	correct: boolean;
	accuracy: number;
	points: number;
	explanation: string;
	expectedAnswer: AnswerValue;
	newRating: number;
	sessionScore: number;
	sessionTotalCount: number;
	unlockedAchievements: string[];
}> {
	return withDbContext(db, ctx, async (tx) => {
		const session = await getGameSessionTx(tx, ctx, {
			sessionId: input.sessionId,
		});

		if (!session) {
			throw new NotFoundError("Sessão não encontrada.");
		}
		if (session.status !== "active") {
			throw new ConflictError("Sessão não está ativa.");
		}
		if (session.mode === "placement") {
			throw new ValidationError("Use o fluxo de nivelamento.");
		}

		const pending = readPendingSession(session.pendingExercise);
		if (!pending?.exercise) {
			throw new ConflictError("Nenhum exercício pendente na sessão.");
		}
		if (pending.exercise.exercise_id !== input.exerciseId) {
			throw new ConflictError("Exercício pendente diferente do enviado.");
		}

		const exercise = pending.exercise;
		const states = await getSkillStatesForSelectionTx(tx, ctx);
		const previousSkillState = states.find(
			(s) => s.skillId === exercise.skill_id,
		);
		const wasWeakSpot = previousSkillState?.weakSpot ?? false;
		const isReview =
			(previousSkillState?.roundsUntilReview ?? 1) === 0 || wasWeakSpot;
		const isAboveLevel =
			exercise.difficulty.score > (previousSkillState?.rating ?? 1.5) + 0.5;
		const recentKeys = await getRecentStructureKeysTx(tx, ctx, { limit: 20 });
		const model = buildPlayerModel(
			ctx.userId ?? "",
			states as unknown as SkillState[],
			recentKeys,
			session.totalCount,
		);

		const result = evaluateAndUpdatePlayer(model, {
			exercise,
			answer: input.answer,
			timeMs: input.timeMs,
		});
		const estimation =
			exercise.challenge_type === "estimativa"
				? evaluateEstimationAccuracy(exercise, input.answer)
				: null;

		await recordAttemptTx(tx, ctx, {
			gameSessionId: session.id,
			exerciseId: exercise.exercise_id,
			generatorId: exercise.generator_id,
			skillId: exercise.skill_id,
			challengeType: exercise.challenge_type,
			level: exercise.level,
			difficultyScore: exercise.difficulty.score,
			difficulty: exercise.difficulty as unknown as Record<string, unknown>,
			parameters: exercise.parameters,
			answerType: exercise.answer_type,
			expectedAnswer: exercise.expected_answer,
			givenAnswer: input.answer,
			correct: result.correct,
			performance: result.performance,
			estimationAccuracy: estimation?.accuracy ?? null,
			timeMs: input.timeMs,
			points: result.points,
			structureKey: exercise.metadata.structure_key,
			seed: exercise.seed,
			sequenceIndex: exercise.metadata.sequence_index,
			exerciseSnapshot: exercise as unknown as Record<string, unknown>,
		});

		const affectedSkillIds = new Set<string>([
			exercise.skill_id,
			...SKILL_GRAPH[exercise.skill_id].related,
		]);
		for (const skillId of affectedSkillIds) {
			const state =
				result.model.skills[skillId as keyof typeof result.model.skills];
			if (!state) {
				continue;
			}
			await upsertSkillStateTx(tx, ctx, {
				skillId: state.skillId,
				rating: state.rating,
				mastery: state.mastery,
				attempts: state.attempts,
				correctCount: state.correctCount,
				streak: state.streak,
				avgTimeMs: state.avgTimeMs,
				reviewInterval: state.reviewInterval,
				roundsUntilReview: state.roundsUntilReview,
				weakSpot: state.weakSpot,
			});
		}

		await updateGeneratorStatTx(tx, {
			generatorId: exercise.generator_id,
			level: exercise.level,
			correct: result.correct,
			timeMs: input.timeMs,
			difficultyScore: exercise.difficulty.score,
		});

		const updatedSession = await incrementGameSessionProgressTx(tx, ctx, {
			sessionId: session.id,
			points: result.points,
			correct: result.correct,
		});

		if (session.mode === "duelo" && session.duelId) {
			await addDuelParticipantProgressTx(tx, ctx, {
				duelId: session.duelId,
				scoreDelta: result.points,
				correctDelta: result.correct ? 1 : 0,
				timeMs: input.timeMs,
			});
		}

		const [profileRow] = await tx
			.select({
				totalPoints: playerProfile.totalPoints,
				patent: playerProfile.patent,
				currentStreakDays: playerProfile.currentStreakDays,
				longestStreakDays: playerProfile.longestStreakDays,
				lastPlayedOn: playerProfile.lastPlayedOn,
				league: playerProfile.league,
				placementCompletedAt: playerProfile.placementCompletedAt,
			})
			.from(playerProfile)
			.where(eq(playerProfile.userId, ctx.userId ?? ""))
			.limit(1);

		if (!profileRow) {
			throw new NotFoundError("Perfil não encontrado.");
		}

		const today = todayInSaoPaulo();
		const streak = nextStreak(
			profileRow.lastPlayedOn,
			profileRow.currentStreakDays,
			profileRow.longestStreakDays,
			today,
		);

		await tx
			.update(playerProfile)
			.set({
				totalPoints: sql`${playerProfile.totalPoints} + ${result.points}`,
				currentStreakDays: streak.currentStreakDays,
				longestStreakDays: streak.longestStreakDays,
				lastPlayedOn: today,
			})
			.where(eq(playerProfile.userId, ctx.userId ?? ""));

		const nextSkillState = result.model.skills[exercise.skill_id];
		const weakSpotRecovered = wasWeakSpot && !nextSkillState.weakSpot;
		const exerciseXp = computeExerciseXp({
			correct: result.correct,
			isReview,
			isAboveLevel,
		});
		const recoveryXp = weakSpotRecovered ? XP_RULES.weakSpotRecovered : 0;
		const totalExerciseXp = exerciseXp + recoveryXp;
		let xpGained = 0;
		let sparksGained = 0;

		if (totalExerciseXp > 0) {
			const recorded = await recordRewardTransactionTx(tx, ctx, {
				currency: "xp",
				amount: totalExerciseXp,
				reason: weakSpotRecovered ? "weak_spot_recovered" : "exercise_correct",
				referenceId: `attempt:${session.id}:${exercise.exercise_id}`,
				metadata: {
					skillId: exercise.skill_id,
					exerciseXp,
					recoveryXp,
				},
			});
			if (recorded) {
				xpGained += totalExerciseXp;
			}
		}

		if (weakSpotRecovered) {
			const recorded = await recordRewardTransactionTx(tx, ctx, {
				currency: "sparks",
				amount: SPARKS_RULES.weakSpotRecovered,
				reason: "weak_spot_recovered",
				referenceId: `recovery:${session.id}:${exercise.exercise_id}`,
				metadata: { skillId: exercise.skill_id },
			});
			if (recorded) {
				sparksGained += SPARKS_RULES.weakSpotRecovered;
			}
		}

		const patentResult = await recalculatePatentTx(tx, ctx, profileRow.patent);

		const achievementResult = await awardAchievementsAndCosmeticsTx(tx, ctx, {
			placementCompletedAt: profileRow.placementCompletedAt,
			currentStreakDays: streak.currentStreakDays,
			league: profileRow.league,
		});
		sparksGained += achievementResult.sparksGained;

		const unlockedItems = [
			...(patentResult.unlockedRankItem ? [patentResult.unlockedRankItem] : []),
			...achievementResult.unlockedItems,
		];

		return {
			correct: result.correct,
			accuracy: estimation?.accuracy ?? result.performance,
			points: result.points,
			xpGained,
			sparksGained,
			weakSpotRecovered,
			newPatent: patentResult.promoted ? patentResult.patent : null,
			explanation: exercise.explanation,
			expectedAnswer: exercise.expected_answer,
			newRating: result.newRating,
			sessionScore: updatedSession.score,
			sessionTotalCount: updatedSession.totalCount,
			unlockedItems,
			unlockedAchievements: achievementResult.unlockedAchievements,
		};
	});
}

export async function finishTrainingSession(
	ctx: DbContext,
	input: { sessionId: string },
) {
	return withDbContext(db, ctx, async (tx) => {
		const session = await getGameSessionTx(tx, ctx, {
			sessionId: input.sessionId,
		});
		if (!session) {
			throw new NotFoundError("Sessão não encontrada.");
		}
		if (session.status !== "active") {
			throw new ConflictError("Sessão não está ativa.");
		}
		if (session.mode === "trilha") {
			throw new ValidationError("Conclua o passo pela trilha.");
		}
		if (session.mode === "placement") {
			throw new ValidationError("Use o fluxo de nivelamento.");
		}

		let dailyResultRecorded = false;
		if (session.mode === "desafio_do_dia") {
			dailyResultRecorded = await recordDailyChallengeResultTx(
				tx,
				ctx,
				session,
			);
		}

		const finishedSession = await finishGameSessionTx(tx, ctx, {
			sessionId: session.id,
		});

		let duelFinalized = false;
		if (session.mode === "duelo" && session.duelId) {
			duelFinalized = await finalizeDuelTx(tx, ctx, {
				duelId: session.duelId,
			});
		}

		let xpGained = 0;
		let sparksGained = 0;

		const practiceRecorded = await recordRewardTransactionTx(tx, ctx, {
			currency: "xp",
			amount: XP_RULES.practiceComplete,
			reason: "practice_complete",
			referenceId: `session:${session.id}`,
			metadata: { mode: session.mode },
		});
		if (practiceRecorded) {
			xpGained += XP_RULES.practiceComplete;
		}

		if (dailyResultRecorded) {
			const dailyXpRecorded = await recordRewardTransactionTx(tx, ctx, {
				currency: "xp",
				amount: XP_RULES.dailyChallenge,
				reason: "daily_challenge",
				referenceId: `daily:${session.id}`,
			});
			if (dailyXpRecorded) {
				xpGained += XP_RULES.dailyChallenge;
			}
			const dailySparksRecorded = await recordRewardTransactionTx(tx, ctx, {
				currency: "sparks",
				amount: SPARKS_RULES.dailyChallenge,
				reason: "daily_challenge",
				referenceId: `daily:${session.id}`,
			});
			if (dailySparksRecorded) {
				sparksGained += SPARKS_RULES.dailyChallenge;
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

		const achievementResult = profileRow
			? await awardAchievementsAndCosmeticsTx(tx, ctx, {
					placementCompletedAt: profileRow.placementCompletedAt,
					currentStreakDays: profileRow.currentStreakDays,
					league: profileRow.league,
				})
			: { unlockedAchievements: [], unlockedItems: [], sparksGained: 0 };

		sparksGained += achievementResult.sparksGained;

		return {
			...finishedSession,
			dailyResultRecorded,
			duelFinalized,
			xpGained,
			sparksGained,
			unlockedItems: achievementResult.unlockedItems,
			unlockedAchievements: achievementResult.unlockedAchievements,
		};
	});
}

export async function getSessionState(
	ctx: DbContext,
	input: { sessionId: string },
) {
	return withDbContext(db, ctx, async (tx) => {
		const session = await getGameSessionTx(tx, ctx, {
			sessionId: input.sessionId,
		});
		if (!session) {
			throw new NotFoundError("Sessão não encontrada.");
		}
		return session;
	});
}
