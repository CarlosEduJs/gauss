import "server-only";

import type { DbContext, Transaction } from "@gauss/db";
import {
	awardAchievementTx,
	cosmeticItem,
	countCompletedTracksTx,
	countCorrectAttemptsByChallengeTypeTx,
	countDailyChallengesCompletedTx,
	countDuelWinsTx,
	getBestEstimationAccuracyTx,
	getSkillStatesForSelectionTx,
	grantCosmeticItemTx,
	listAchievementCatalogTx,
	listEarnedAchievementCodesTx,
	recordRewardTransactionTx,
	withDbContext,
} from "@gauss/db";
import { SKILLS_BY_AREA, type SkillArea } from "@gauss/generators";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { computeAchievementSparks } from "./gamification-rules";

export interface AchievementEvaluationContext {
	placementCompletedAt: Date | null;
	currentStreakDays: number;
	league: "bronze" | "prata" | "ouro";
}

const LEAGUE_ORDER: Record<"bronze" | "prata" | "ouro", number> = {
	bronze: 0,
	prata: 1,
	ouro: 2,
};

async function meetsCriteria(
	tx: Transaction,
	ctx: DbContext,
	criteria: Record<string, unknown>,
	context: AchievementEvaluationContext,
): Promise<boolean> {
	switch (criteria.type) {
		case "placement_completed":
			return context.placementCompletedAt !== null;

		case "tracks_completed":
			return (
				(await countCompletedTracksTx(tx, ctx)) >= Number(criteria.count ?? 0)
			);

		case "streak_days":
			return context.currentStreakDays >= Number(criteria.days ?? 0);

		case "area_mastery": {
			const area = criteria.area as SkillArea;
			const skillIds = SKILLS_BY_AREA[area] ?? [];
			if (skillIds.length === 0) {
				return false;
			}
			const states = await getSkillStatesForSelectionTx(tx, ctx);
			const masteryById = new Map(
				states.map((state) => [state.skillId, state.mastery]),
			);
			const minMastery = Number(criteria.minMastery ?? 1);
			return skillIds.every(
				(skillId) => (masteryById.get(skillId) ?? 0) >= minMastery,
			);
		}

		case "daily_completed":
			return (
				(await countDailyChallengesCompletedTx(tx, ctx)) >=
				Number(criteria.count ?? 0)
			);

		case "duel_wins":
			return (await countDuelWinsTx(tx, ctx)) >= Number(criteria.count ?? 0);

		case "estimation_accuracy": {
			const best = await getBestEstimationAccuracyTx(tx, ctx);
			return best !== null && best >= Number(criteria.minAccuracy ?? 1);
		}

		case "challenge_type_correct":
			return (
				(await countCorrectAttemptsByChallengeTypeTx(tx, ctx, {
					challengeType: String(criteria.challengeType),
				})) >= Number(criteria.count ?? 0)
			);

		case "league": {
			const target = criteria.league as "bronze" | "prata" | "ouro";
			return LEAGUE_ORDER[context.league] >= (LEAGUE_ORDER[target] ?? 0);
		}

		default:
			return false;
	}
}

export async function checkAndAwardAchievementsTx(
	tx: Transaction,
	ctx: DbContext,
	context: AchievementEvaluationContext,
): Promise<string[]> {
	const catalog = await listAchievementCatalogTx(tx);
	const earned = await listEarnedAchievementCodesTx(tx, ctx);
	const unlocked: string[] = [];

	for (const item of catalog) {
		if (earned.has(item.code)) {
			continue;
		}
		if (await meetsCriteria(tx, ctx, item.criteria, context)) {
			const awarded = await awardAchievementTx(tx, ctx, item.code);
			if (awarded) {
				unlocked.push(item.code);
			}
		}
	}

	return unlocked;
}

export async function awardAchievementsAndCosmeticsTx(
	tx: Transaction,
	ctx: DbContext,
	context: AchievementEvaluationContext,
): Promise<{
	unlockedAchievements: string[];
	unlockedItems: string[];
	sparksGained: number;
}> {
	const catalog = await listAchievementCatalogTx(tx);
	const catalogByCode = new Map(catalog.map((item) => [item.code, item]));
	const unlockedAchievements = await checkAndAwardAchievementsTx(
		tx,
		ctx,
		context,
	);

	if (unlockedAchievements.length === 0) {
		return {
			unlockedAchievements: [],
			unlockedItems: [],
			sparksGained: 0,
		};
	}

	const unlockedItems: string[] = [];
	let sparksGained = 0;

	for (const code of unlockedAchievements) {
		const ach = catalogByCode.get(code);
		const sparks = computeAchievementSparks(ach?.rarity ?? "common");
		const recorded = await recordRewardTransactionTx(tx, ctx, {
			currency: "sparks",
			amount: sparks,
			reason: "achievement",
			referenceId: code,
			metadata: { achievementCode: code },
		});
		if (recorded) {
			sparksGained += sparks;
		}

		const linkedItems = await tx
			.select({ code: cosmeticItem.code })
			.from(cosmeticItem)
			.where(
				and(
					eq(cosmeticItem.enabled, true),
					sql`${cosmeticItem.unlockCriteria}->>'achievementCode' = ${code}`,
				),
			);

		for (const item of linkedItems) {
			const granted = await grantCosmeticItemTx(tx, ctx, {
				itemCode: item.code,
				source: "achievement",
				metadata: { achievementCode: code },
			});
			if (granted) {
				unlockedItems.push(item.code);
			}
		}
	}

	return {
		unlockedAchievements,
		unlockedItems,
		sparksGained,
	};
}

export async function listAchievements(ctx: DbContext) {
	return withDbContext(db, ctx, async (tx) => {
		const catalog = await listAchievementCatalogTx(tx);
		const earned = await listEarnedAchievementCodesTx(tx, ctx);
		return catalog.map((item) => ({
			...item,
			earned: earned.has(item.code),
		}));
	});
}
