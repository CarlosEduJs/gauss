import "server-only";

import {
	createGameSession,
	type DbContext,
	finishGameSessionTx,
	getGameSessionTx,
	getPlayerProfile,
	getRecentStructureKeysTx,
	getSkillStatesForSelectionTx,
	grantDefaultCosmeticsTx,
	playerProfile,
	recordAttemptTx,
	skillState,
	type Transaction,
	updateGameSessionTotalsTx,
	upsertSkillStateTx,
	withDbContext,
} from "@gauss/db";

import {
	type AnswerValue,
	applyPlacementResults,
	computePerformance,
	createInitialSkillState,
	evaluateEstimationAccuracy,
	generatePlacementSequence,
	isCorrectAnswer,
	type PlacementObservation,
	SKILL_GRAPH,
	SKILL_IDS,
	type SkillState,
} from "@gauss/generators";
import { eq } from "drizzle-orm";

import { db } from "../db";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import { awardAchievementsAndCosmeticsTx } from "./achievements";
import { recalculatePatentTx } from "./gamification";
import {
	buildPlayerModel,
	type PublicExercise,
	randomSeed,
	toPublicExercise,
} from "./shared";

export interface PlacementAnswerInput {
	exerciseId: string;
	answer: AnswerValue;
	timeMs: number;
}

async function ensurePlayerInitializedTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<typeof playerProfile.$inferSelect> {
	const userId = ctx.userId;
	if (!userId) {
		throw new ValidationError("Usuário não informado.");
	}

	const [existing] = await tx
		.select()
		.from(playerProfile)
		.where(eq(playerProfile.userId, userId))
		.limit(1);

	if (!existing) {
		await tx.insert(playerProfile).values({ userId }).onConflictDoNothing();
	}

	const initialStates = SKILL_IDS.map((skillId) => {
		const state = createInitialSkillState(skillId);
		return {
			userId,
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
		};
	});

	await tx.insert(skillState).values(initialStates).onConflictDoNothing();
	await grantDefaultCosmeticsTx(tx, ctx);

	const [profile] = await tx
		.select()
		.from(playerProfile)
		.where(eq(playerProfile.userId, userId))
		.limit(1);

	if (!profile) {
		throw new NotFoundError("Perfil não encontrado.");
	}

	if (
		!profile.selectedAvatarCode ||
		!profile.selectedFrameCode ||
		!profile.selectedTitleCode
	) {
		await tx
			.update(playerProfile)
			.set({
				selectedAvatarCode:
					profile.selectedAvatarCode ?? "avatar_cavaleiro_de_brasas",
				selectedFrameCode: profile.selectedFrameCode ?? "frame_simple",
				selectedTitleCode: profile.selectedTitleCode ?? "title_number_explorer",
			})
			.where(eq(playerProfile.userId, userId));
	}

	return profile;
}

export async function ensurePlayerInitialized(ctx: DbContext) {
	await withDbContext(db, ctx, async (tx) => {
		await ensurePlayerInitializedTx(tx, ctx);
	});

	const profile = await getPlayerProfile(db, ctx);
	if (!profile) {
		throw new NotFoundError("Perfil não encontrado.");
	}
	return profile;
}

export async function startPlacementSession(ctx: DbContext): Promise<{
	sessionId: string;
	exercises: PublicExercise[];
}> {
	const profile = await ensurePlayerInitialized(ctx);
	if (profile.placementCompletedAt) {
		throw new ConflictError("Nivelamento já concluído.");
	}

	const session = await createGameSession(db, ctx, {
		mode: "placement",
		seed: randomSeed(),
	});

	const exercises = generatePlacementSequence(session.seed);

	return {
		sessionId: session.id,
		exercises: exercises.map(toPublicExercise),
	};
}

export async function completePlacement(
	ctx: DbContext,
	input: { sessionId: string; answers: PlacementAnswerInput[] },
): Promise<{
	correctCount: number;
	totalCount: number;
	unlockedAchievements: string[];
}> {
	return withDbContext(db, ctx, async (tx) => {
		const session = await getGameSessionTx(tx, ctx, {
			sessionId: input.sessionId,
		});

		if (!session) {
			throw new NotFoundError("Sessão de nivelamento não encontrada.");
		}
		if (session.mode !== "placement") {
			throw new ValidationError("Sessão não é de nivelamento.");
		}
		if (session.status !== "active") {
			throw new ConflictError("Sessão de nivelamento já finalizada.");
		}

		const profileRow = await ensurePlayerInitializedTx(tx, ctx);
		if (profileRow.placementCompletedAt) {
			throw new ConflictError("Nivelamento já concluído.");
		}

		const exercises = generatePlacementSequence(session.seed);
		const answersByExerciseId = new Map(
			input.answers.map((item) => [item.exerciseId, item]),
		);

		const states = await getSkillStatesForSelectionTx(tx, ctx);
		const recentKeys = await getRecentStructureKeysTx(tx, ctx, { limit: 20 });
		const model = buildPlayerModel(
			ctx.userId ?? "",
			states as unknown as SkillState[],
			recentKeys,
			session.totalCount,
		);

		const observations: PlacementObservation[] = [];
		let correctCount = 0;
		let score = 0;

		for (const exercise of exercises) {
			const answer = answersByExerciseId.get(exercise.exercise_id);
			if (!answer) {
				throw new ValidationError(
					`Resposta ausente para o exercício ${exercise.exercise_id}.`,
				);
			}

			const estimation =
				exercise.challenge_type === "estimativa"
					? evaluateEstimationAccuracy(exercise, answer.answer)
					: null;
			const correct = estimation
				? estimation.correct
				: isCorrectAnswer(exercise, answer.answer);
			const performance = computePerformance(
				correct,
				answer.timeMs,
				exercise.level,
			);
			const points = correct
				? Math.max(20, Math.round(100 * exercise.difficulty.score))
				: 0;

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
				givenAnswer: answer.answer,
				correct,
				performance,
				estimationAccuracy: estimation?.accuracy ?? null,
				timeMs: answer.timeMs,
				points,
				structureKey: exercise.metadata.structure_key,
				seed: exercise.seed,
				sequenceIndex: exercise.metadata.sequence_index,
				exerciseSnapshot: exercise as unknown as Record<string, unknown>,
			});

			observations.push({
				area: SKILL_GRAPH[exercise.skill_id].area,
				correct,
				performance,
				difficultyScore: exercise.difficulty.score,
			});

			if (correct) {
				correctCount += 1;
				score += points;
			}
		}

		const placedModel = applyPlacementResults(model, observations);
		for (const skillId of SKILL_IDS) {
			const state = placedModel.skills[skillId];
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

		const placementCompletedAt = new Date();
		await tx
			.update(playerProfile)
			.set({ placementCompletedAt })
			.where(eq(playerProfile.userId, ctx.userId ?? ""));

		await updateGameSessionTotalsTx(tx, ctx, {
			sessionId: session.id,
			score,
			correctCount,
			totalCount: exercises.length,
		});
		await finishGameSessionTx(tx, ctx, { sessionId: session.id });

		const patentResult = await recalculatePatentTx(tx, ctx, profileRow.patent);

		const achievementResult = await awardAchievementsAndCosmeticsTx(tx, ctx, {
			placementCompletedAt,
			currentStreakDays: profileRow.currentStreakDays,
			league: profileRow.league,
		});

		const unlockedItems = [
			...(patentResult.unlockedRankItem ? [patentResult.unlockedRankItem] : []),
			...achievementResult.unlockedItems,
		];

		return {
			correctCount,
			totalCount: exercises.length,
			patent: patentResult.patent,
			newPatent: patentResult.promoted ? patentResult.patent : null,
			sparksGained: achievementResult.sparksGained,
			unlockedItems,
			unlockedAchievements: achievementResult.unlockedAchievements,
		};
	});
}
