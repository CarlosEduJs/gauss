import { and, asc, desc, eq, inArray, lte, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import { exerciseAttempt, generatorStat, skillState } from "../schema";
import type { SkillStateDTO } from "./profile";
import { clampCursorLimit, resolveUserContext } from "./shared";

export type Level =
	| "inicial"
	| "basico"
	| "intermediario"
	| "avancado"
	| "superior";

export type ChallengeType =
	| "conta_direta"
	| "estimativa"
	| "conta_reversa"
	| "verdadeiro_ou_falso"
	| "quebra_cabeca"
	| "mercadinho"
	| "sequencia";

export type AnswerType =
	| "integer"
	| "decimal"
	| "expression"
	| "term_set"
	| "fraction"
	| "percentage"
	| "ratio"
	| "representation"
	| "comparison_symbol"
	| "boolean";

export interface GeneratorStatDTO {
	generatorId: string;
	level: Level;
	attempts: number;
	correctCount: number;
	avgTimeMs: number;
	avgDifficulty: number;
	accuracy: number;
	updatedAt: Date;
}

export interface AttemptInput {
	gameSessionId: string;
	exerciseId: string;
	generatorId: string;
	skillId: string;
	challengeType: ChallengeType;
	level: Level;
	difficultyScore: number;
	difficulty: Record<string, unknown>;
	parameters: Record<string, unknown>;
	answerType: AnswerType;
	expectedAnswer: unknown;
	givenAnswer?: unknown;
	correct: boolean;
	performance: number;
	estimationAccuracy?: number | null;
	timeMs: number;
	points: number;
	structureKey: string;
	seed: number;
	sequenceIndex: number;
	exerciseSnapshot: Record<string, unknown>;
}

export interface AttemptDTO {
	id: string;
	gameSessionId: string;
	exerciseId: string;
	generatorId: string;
	skillId: string;
	correct: boolean;
	performance: number;
	points: number;
	createdAt: Date;
}

export interface SkillStateUpdateInput {
	skillId: string;
	rating: number;
	mastery: number;
	attempts: number;
	correctCount: number;
	streak: number;
	avgTimeMs: number;
	reviewInterval: number;
	roundsUntilReview: number;
	weakSpot: boolean;
	lastPracticedAt?: Date;
}

export interface UpdateGeneratorStatInput {
	generatorId: string;
	level: Level;
	correct: boolean;
	timeMs: number;
	difficultyScore: number;
}

function toSkillStateDTO(row: typeof skillState.$inferSelect): SkillStateDTO {
	return {
		skillId: row.skillId,
		rating: row.rating,
		mastery: row.mastery,
		attempts: row.attempts,
		correctCount: row.correctCount,
		streak: row.streak,
		avgTimeMs: row.avgTimeMs,
		reviewInterval: row.reviewInterval,
		roundsUntilReview: row.roundsUntilReview,
		weakSpot: row.weakSpot,
		lastPracticedAt: row.lastPracticedAt,
	};
}

export async function getSkillStatesForSelectionTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<SkillStateDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const rows = await tx
		.select()
		.from(skillState)
		.where(eq(skillState.userId, safeCtx.userId))
		.orderBy(asc(skillState.skillId));

	return rows.map(toSkillStateDTO);
}

export async function getSkillStatesForSelection(
	db: Database,
	ctx: DbContext,
): Promise<SkillStateDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		return getSkillStatesForSelectionTx(tx, safeCtx);
	});
}

export async function getReviewQueue(
	db: Database,
	ctx: DbContext,
	input: { limit?: number } = {},
): Promise<SkillStateDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);

	return withDbContext(db, safeCtx, async (tx) => {
		const rows = await tx
			.select()
			.from(skillState)
			.where(
				and(
					eq(skillState.userId, safeCtx.userId),
					lte(skillState.roundsUntilReview, 0),
				),
			)
			.orderBy(
				desc(skillState.weakSpot),
				asc(skillState.roundsUntilReview),
				asc(skillState.mastery),
			)
			.limit(limit);

		return rows.map(toSkillStateDTO);
	});
}

export async function getGeneratorStats(
	db: Database,
	ctx: DbContext,
	input: { generatorIds: string[]; level?: Level },
): Promise<GeneratorStatDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	if (input.generatorIds.length === 0) {
		return [];
	}

	return withDbContext(db, safeCtx, async (tx) => {
		const whereClause = input.level
			? and(
					inArray(generatorStat.generatorId, input.generatorIds),
					eq(generatorStat.level, input.level),
				)
			: inArray(generatorStat.generatorId, input.generatorIds);

		return tx.select().from(generatorStat).where(whereClause);
	});
}

export async function getRecentStructureKeysTx(
	tx: Transaction,
	ctx: DbContext,
	input: { limit?: number } = {},
): Promise<string[]> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const rows = await tx
		.select({ structureKey: exerciseAttempt.structureKey })
		.from(exerciseAttempt)
		.where(eq(exerciseAttempt.userId, safeCtx.userId))
		.orderBy(desc(exerciseAttempt.createdAt))
		.limit(limit);

	return rows.map((row) => row.structureKey);
}

export async function getRecentStructureKeys(
	db: Database,
	ctx: DbContext,
	input: { limit?: number } = {},
): Promise<string[]> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		return getRecentStructureKeysTx(tx, safeCtx, input);
	});
}

export async function recordAttemptTx(
	tx: Transaction,
	ctx: DbContext,
	input: AttemptInput,
): Promise<AttemptDTO> {
	const safeCtx = resolveUserContext(ctx);
	const [inserted] = await tx
		.insert(exerciseAttempt)
		.values({
			userId: safeCtx.userId,
			gameSessionId: input.gameSessionId,
			exerciseId: input.exerciseId,
			generatorId: input.generatorId,
			skillId: input.skillId,
			challengeType: input.challengeType,
			level: input.level,
			difficultyScore: input.difficultyScore,
			difficulty: input.difficulty,
			parameters: input.parameters,
			answerType: input.answerType,
			expectedAnswer: input.expectedAnswer,
			givenAnswer: input.givenAnswer ?? null,
			correct: input.correct,
			performance: input.performance,
			estimationAccuracy: input.estimationAccuracy ?? null,
			timeMs: input.timeMs,
			points: input.points,
			structureKey: input.structureKey,
			seed: input.seed,
			sequenceIndex: input.sequenceIndex,
			exerciseSnapshot: input.exerciseSnapshot,
		})
		.returning({
			id: exerciseAttempt.id,
			gameSessionId: exerciseAttempt.gameSessionId,
			exerciseId: exerciseAttempt.exerciseId,
			generatorId: exerciseAttempt.generatorId,
			skillId: exerciseAttempt.skillId,
			correct: exerciseAttempt.correct,
			performance: exerciseAttempt.performance,
			points: exerciseAttempt.points,
			createdAt: exerciseAttempt.createdAt,
		});

	if (!inserted) {
		throw new Error("Falha ao registrar tentativa de exercício.");
	}
	return inserted;
}

export async function recordAttempt(
	db: Database,
	ctx: DbContext,
	input: AttemptInput,
): Promise<AttemptDTO> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		return recordAttemptTx(tx, safeCtx, input);
	});
}

export async function upsertSkillStateTx(
	tx: Transaction,
	ctx: DbContext,
	input: SkillStateUpdateInput,
): Promise<SkillStateDTO> {
	const safeCtx = resolveUserContext(ctx);
	const practicedAt = input.lastPracticedAt ?? new Date();
	const [row] = await tx
		.insert(skillState)
		.values({
			userId: safeCtx.userId,
			skillId: input.skillId,
			rating: input.rating,
			mastery: input.mastery,
			attempts: input.attempts,
			correctCount: input.correctCount,
			streak: input.streak,
			avgTimeMs: input.avgTimeMs,
			reviewInterval: input.reviewInterval,
			roundsUntilReview: input.roundsUntilReview,
			weakSpot: input.weakSpot,
			lastPracticedAt: practicedAt,
		})
		.onConflictDoUpdate({
			target: [skillState.userId, skillState.skillId],
			set: {
				rating: input.rating,
				mastery: input.mastery,
				attempts: input.attempts,
				correctCount: input.correctCount,
				streak: input.streak,
				avgTimeMs: input.avgTimeMs,
				reviewInterval: input.reviewInterval,
				roundsUntilReview: input.roundsUntilReview,
				weakSpot: input.weakSpot,
				lastPracticedAt: practicedAt,
			},
		})
		.returning();

	if (!row) {
		throw new Error("Falha ao atualizar estado da habilidade.");
	}
	return toSkillStateDTO(row);
}

export async function upsertSkillState(
	db: Database,
	ctx: DbContext,
	input: SkillStateUpdateInput,
): Promise<SkillStateDTO> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		return upsertSkillStateTx(tx, safeCtx, input);
	});
}

export async function updateGeneratorStatTx(
	tx: Transaction,
	input: UpdateGeneratorStatInput,
): Promise<void> {
	await tx.execute(
		sql`select app_private.upsert_generator_stat(${input.generatorId}, ${input.level}, ${input.correct}, ${input.timeMs}, ${input.difficultyScore})`,
	);
}

export async function updateGeneratorStat(
	db: Database,
	ctx: DbContext,
	input: UpdateGeneratorStatInput,
): Promise<GeneratorStatDTO> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		await updateGeneratorStatTx(tx, input);
		const [row] = await tx
			.select()
			.from(generatorStat)
			.where(
				and(
					eq(generatorStat.generatorId, input.generatorId),
					eq(generatorStat.level, input.level),
				),
			)
			.limit(1);

		if (!row) {
			throw new Error("Falha ao atualizar estatística do gerador.");
		}
		return row;
	});
}
