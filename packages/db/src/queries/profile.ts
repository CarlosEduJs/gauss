import { and, asc, count, desc, eq, lt, or, sql } from "drizzle-orm";

import { type Database, type DbContext, withDbContext } from "../index";
import {
	achievement,
	playerProfile,
	skillState,
	user,
	userAchievement,
} from "../schema";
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

export type League = "bronze" | "prata" | "ouro";

export type Patent =
	| "observador"
	| "aprendiz_numerico"
	| "calculista"
	| "estrategista"
	| "analista"
	| "investigador"
	| "mestre_do_padrao"
	| "pensador_quantitativo"
	| "sabio_de_gauss";

export interface PlayerProfileDTO {
	userId: string;
	name: string;
	handle: string | null;
	image: string | null;
	totalPoints: number;
	xp: number;
	patent: Patent;
	sparksBalance: number;
	selectedAvatarCode: string | null;
	selectedFrameCode: string | null;
	selectedTitleCode: string | null;
	pinnedBadgeCodes: string[];
	currentStreakDays: number;
	longestStreakDays: number;
	lastPlayedOn: string | null;
	league: League;
	placementCompletedAt: Date | null;
}

export interface SkillStateDTO {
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
	lastPracticedAt: Date | null;
}

export interface PlayerOverviewDTO {
	profile: PlayerProfileDTO;
	achievementsCount: number;
	weakSkillsCount: number;
	focusSkills: SkillStateDTO[];
}

export interface UserAchievementDTO {
	code: string;
	name: string;
	description: string | null;
	category: string;
	tier: string | null;
	iconCode: string | null;
	rarity: string;
	points: number;
	earnedAt: Date;
	metadata: Record<string, unknown>;
}

export interface LeagueLeaderboardEntryDTO {
	rank: number;
	userId: string;
	name: string;
	handle: string | null;
	league: League;
	totalPoints: number;
}

export interface ListSkillStatesInput {
	weakSpotOnly?: boolean;
}

export interface ListWeakSkillsInput {
	limit?: number;
}

export interface GetLeagueLeaderboardInput extends OffsetPageInput {
	league: League;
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

export async function getPlayerProfile(
	db: Database,
	ctx: DbContext,
): Promise<PlayerProfileDTO | null> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		const [row] = await tx
			.select({
				userId: playerProfile.userId,
				name: user.name,
				handle: user.handle,
				image: user.image,
				totalPoints: playerProfile.totalPoints,
				xp: playerProfile.xp,
				patent: playerProfile.patent,
				sparksBalance: playerProfile.sparksBalance,
				selectedAvatarCode: playerProfile.selectedAvatarCode,
				selectedFrameCode: playerProfile.selectedFrameCode,
				selectedTitleCode: playerProfile.selectedTitleCode,
				pinnedBadgeCodes: playerProfile.pinnedBadgeCodes,
				currentStreakDays: playerProfile.currentStreakDays,
				longestStreakDays: playerProfile.longestStreakDays,
				lastPlayedOn: playerProfile.lastPlayedOn,
				league: playerProfile.league,
				placementCompletedAt: playerProfile.placementCompletedAt,
			})
			.from(playerProfile)
			.innerJoin(user, eq(user.id, playerProfile.userId))
			.where(eq(playerProfile.userId, safeCtx.userId))
			.limit(1);

		return row ?? null;
	});
}

export async function getPlayerOverview(
	db: Database,
	ctx: DbContext,
): Promise<PlayerOverviewDTO | null> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		const [profile] = await tx
			.select({
				userId: playerProfile.userId,
				name: user.name,
				handle: user.handle,
				image: user.image,
				totalPoints: playerProfile.totalPoints,
				xp: playerProfile.xp,
				patent: playerProfile.patent,
				sparksBalance: playerProfile.sparksBalance,
				selectedAvatarCode: playerProfile.selectedAvatarCode,
				selectedFrameCode: playerProfile.selectedFrameCode,
				selectedTitleCode: playerProfile.selectedTitleCode,
				pinnedBadgeCodes: playerProfile.pinnedBadgeCodes,
				currentStreakDays: playerProfile.currentStreakDays,
				longestStreakDays: playerProfile.longestStreakDays,
				lastPlayedOn: playerProfile.lastPlayedOn,
				league: playerProfile.league,
				placementCompletedAt: playerProfile.placementCompletedAt,
			})
			.from(playerProfile)
			.innerJoin(user, eq(user.id, playerProfile.userId))
			.where(eq(playerProfile.userId, safeCtx.userId))
			.limit(1);

		if (!profile) {
			return null;
		}

		const [achRow] = await tx
			.select({ total: count() })
			.from(userAchievement)
			.where(eq(userAchievement.userId, safeCtx.userId));

		const [weakRow] = await tx
			.select({ total: count() })
			.from(skillState)
			.where(
				and(
					eq(skillState.userId, safeCtx.userId),
					eq(skillState.weakSpot, true),
				),
			);

		const focusRows = await tx
			.select()
			.from(skillState)
			.where(eq(skillState.userId, safeCtx.userId))
			.orderBy(desc(skillState.weakSpot), asc(skillState.mastery))
			.limit(5);

		return {
			profile,
			achievementsCount: Number(achRow?.total ?? 0),
			weakSkillsCount: Number(weakRow?.total ?? 0),
			focusSkills: focusRows.map(toSkillStateDTO),
		};
	});
}

export async function listSkillStates(
	db: Database,
	ctx: DbContext,
	input: ListSkillStatesInput = {},
): Promise<SkillStateDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) => {
		const condition = input.weakSpotOnly
			? and(
					eq(skillState.userId, safeCtx.userId),
					eq(skillState.weakSpot, true),
				)
			: eq(skillState.userId, safeCtx.userId);

		const rows = await tx
			.select()
			.from(skillState)
			.where(condition)
			.orderBy(asc(skillState.skillId));

		return rows.map(toSkillStateDTO);
	});
}

export async function listWeakSkills(
	db: Database,
	ctx: DbContext,
	input: ListWeakSkillsInput = {},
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
					eq(skillState.weakSpot, true),
				),
			)
			.orderBy(asc(skillState.mastery), asc(skillState.skillId))
			.limit(limit);

		return rows.map(toSkillStateDTO);
	});
}

export async function listUserAchievements(
	db: Database,
	ctx: DbContext,
	input: CursorPageInput = {},
): Promise<CursorPageOutput<UserAchievementDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const whereClause = cursor
			? and(
					eq(userAchievement.userId, safeCtx.userId),
					or(
						lt(userAchievement.earnedAt, cursor.ts),
						and(
							eq(userAchievement.earnedAt, cursor.ts),
							lt(userAchievement.achievementCode, cursor.id),
						),
					),
				)
			: eq(userAchievement.userId, safeCtx.userId);

		const rows = await tx
			.select({
				code: achievement.code,
				name: achievement.name,
				description: achievement.description,
				category: achievement.category,
				tier: achievement.tier,
				iconCode: achievement.iconCode,
				rarity: achievement.rarity,
				points: achievement.points,
				earnedAt: userAchievement.earnedAt,
				metadata: userAchievement.metadata,
			})
			.from(userAchievement)
			.innerJoin(
				achievement,
				eq(achievement.code, userAchievement.achievementCode),
			)
			.where(whereClause)
			.orderBy(
				desc(userAchievement.earnedAt),
				desc(userAchievement.achievementCode),
			)
			.limit(limit + 1);

		const hasMore = rows.length > limit;
		const items = hasMore ? rows.slice(0, limit) : rows;
		const last = items[items.length - 1];

		return {
			items,
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.earnedAt, last.code) : null,
		};
	});
}

/**
 * @requires-rls-view Ranking cross-user: a policy atual de `player_profile`
 * restringe SELECT ao próprio usuário ou admin. Expor apenas via view/função dedicada.
 */
export async function getLeagueLeaderboard(
	db: Database,
	ctx: DbContext,
	input: GetLeagueLeaderboardInput,
): Promise<LeagueLeaderboardEntryDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const { limit, offset } = clampRankingPagination(input);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.get_league_leaderboard(${input.league}::public.league, ${limit}, ${offset})`,
		);
		const rows = rowsFromExecute<{
			user_id: string;
			name: string;
			handle: string | null;
			league: League;
			total_points: number;
		}>(result);

		return rows.map((row, index) => ({
			rank: offset + index + 1,
			userId: row.user_id,
			name: row.name,
			handle: row.handle,
			league: row.league,
			totalPoints: row.total_points,
		}));
	});
}
