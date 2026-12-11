import { and, asc, eq, isNotNull, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import {
	achievement,
	cosmeticItem,
	dailyChallengeResult,
	duelParticipant,
	exerciseAttempt,
	userAchievement,
	userTrackProgress,
} from "../schema";
import { resolveUserContext } from "./shared";

export interface AchievementDTO {
	code: string;
	name: string;
	description: string | null;
	category: string;
	tier: string | null;
	iconCode: string | null;
	iconSvg: string | null;
	rarity: string;
	hidden: boolean;
	criteria: Record<string, unknown>;
	points: number;
	earnedAt: Date | null;
}

export async function listAchievementCatalogTx(
	tx: Transaction,
): Promise<Omit<AchievementDTO, "earnedAt">[]> {
	const rows = await tx
		.select({
			code: achievement.code,
			name: achievement.name,
			description: achievement.description,
			category: achievement.category,
			tier: achievement.tier,
			iconCode: achievement.iconCode,
			iconSvg: cosmeticItem.svg,
			rarity: achievement.rarity,
			hidden: achievement.hidden,
			criteria: achievement.criteria,
			points: achievement.points,
		})
		.from(achievement)
		.leftJoin(cosmeticItem, eq(cosmeticItem.code, achievement.iconCode))
		.orderBy(asc(achievement.points), asc(achievement.code));

	return rows.map((row) => ({
		...row,
		iconSvg: row.iconSvg ?? null,
		criteria: row.criteria ?? {},
	}));
}

export async function listEarnedAchievementCodesTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<Set<string>> {
	const safeCtx = resolveUserContext(ctx);
	const rows = await tx
		.select({ code: userAchievement.achievementCode })
		.from(userAchievement)
		.where(eq(userAchievement.userId, safeCtx.userId));

	return new Set(rows.map((row) => row.code));
}

export async function awardAchievementTx(
	tx: Transaction,
	ctx: DbContext,
	code: string,
): Promise<boolean> {
	const safeCtx = resolveUserContext(ctx);
	const result = await tx.execute(
		sql`select app_private.award_achievement_self(${safeCtx.userId}, ${code}) as awarded`,
	);
	const results = Array.isArray(result) ? result : [result];
	const rows = results[0]?.rows as { awarded: boolean }[] | undefined;
	return rows?.[0]?.awarded ?? false;
}

export async function countCompletedTracksTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<number> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({ value: sql<number>`count(*)::int` })
		.from(userTrackProgress)
		.where(
			and(
				eq(userTrackProgress.userId, safeCtx.userId),
				isNotNull(userTrackProgress.completedAt),
			),
		);
	return row?.value ?? 0;
}

export async function countDailyChallengesCompletedTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<number> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({ value: sql<number>`count(*)::int` })
		.from(dailyChallengeResult)
		.where(eq(dailyChallengeResult.userId, safeCtx.userId));
	return row?.value ?? 0;
}

export async function countDuelWinsTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<number> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({ value: sql<number>`count(*)::int` })
		.from(duelParticipant)
		.where(
			and(
				eq(duelParticipant.userId, safeCtx.userId),
				eq(duelParticipant.rank, 1),
			),
		);
	return row?.value ?? 0;
}

export async function countCorrectAttemptsByChallengeTypeTx(
	tx: Transaction,
	ctx: DbContext,
	input: { challengeType: string },
): Promise<number> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({ value: sql<number>`count(*)::int` })
		.from(exerciseAttempt)
		.where(
			and(
				eq(exerciseAttempt.userId, safeCtx.userId),
				eq(exerciseAttempt.challengeType, input.challengeType as never),
				eq(exerciseAttempt.correct, true),
			),
		);
	return row?.value ?? 0;
}

export async function getBestEstimationAccuracyTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<number | null> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({
			value: sql<number | null>`max(${exerciseAttempt.estimationAccuracy})`,
		})
		.from(exerciseAttempt)
		.where(eq(exerciseAttempt.userId, safeCtx.userId));
	return row?.value ?? null;
}

export async function listAchievements(
	db: Database,
	ctx: DbContext,
): Promise<AchievementDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		const catalog = await listAchievementCatalogTx(tx);
		const earned = await tx
			.select({
				code: userAchievement.achievementCode,
				earnedAt: userAchievement.earnedAt,
			})
			.from(userAchievement)
			.where(eq(userAchievement.userId, safeCtx.userId));
		const earnedAtByCode = new Map(
			earned.map((row) => [row.code, row.earnedAt]),
		);

		return catalog.map((item) => ({
			...item,
			earnedAt: earnedAtByCode.get(item.code) ?? null,
		}));
	});
}
