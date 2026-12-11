import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	real,
	text,
	timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { cosmeticItem } from "./cosmetics";
import { leagueEnum, patentEnum } from "./enums";

export const playerProfile = pgTable(
	"player_profile",
	{
		userId: text("user_id")
			.primaryKey()
			.references(() => user.id, { onDelete: "cascade" }),
		totalPoints: integer("total_points").default(0).notNull(),
		xp: integer("xp").default(0).notNull(),
		patent: patentEnum("patent").default("observador").notNull(),
		sparksBalance: integer("sparks_balance").default(0).notNull(),
		selectedAvatarCode: text("selected_avatar_code").references(
			() => cosmeticItem.code,
			{ onDelete: "set null" },
		),
		selectedFrameCode: text("selected_frame_code").references(
			() => cosmeticItem.code,
			{ onDelete: "set null" },
		),
		selectedTitleCode: text("selected_title_code").references(
			() => cosmeticItem.code,
			{ onDelete: "set null" },
		),
		pinnedBadgeCodes: jsonb("pinned_badge_codes")
			.$type<string[]>()
			.default(sql`'[]'::jsonb`)
			.notNull(),
		currentStreakDays: integer("current_streak_days").default(0).notNull(),
		longestStreakDays: integer("longest_streak_days").default(0).notNull(),
		lastPlayedOn: date("last_played_on"),
		league: leagueEnum("league").default("bronze").notNull(),
		placementCompletedAt: timestamp("placement_completed_at", {
			withTimezone: true,
		}),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		index("player_profile_league_points_idx").on(
			table.league,
			table.totalPoints.desc(),
		),
		index("player_profile_totalPoints_idx").on(table.totalPoints.desc()),
		index("player_profile_xp_idx").on(table.xp.desc()),
		check("player_profile_points_check", sql`${table.totalPoints} >= 0`),
		check("player_profile_xp_check", sql`${table.xp} >= 0`),
		check("player_profile_sparks_check", sql`${table.sparksBalance} >= 0`),
		check(
			"player_profile_pinned_badges_len_check",
			sql`jsonb_typeof(${table.pinnedBadgeCodes}) = 'array' AND jsonb_array_length(${table.pinnedBadgeCodes}) <= 3`,
		),
		check(
			"player_profile_current_streak_check",
			sql`${table.currentStreakDays} >= 0`,
		),
		check(
			"player_profile_longest_streak_check",
			sql`${table.longestStreakDays} >= 0`,
		),
	],
);

export const skillState = pgTable(
	"skill_state",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		skillId: text("skill_id").notNull(),
		rating: real("rating").default(1.5).notNull(),
		mastery: real("mastery").default(0.125).notNull(),
		attempts: integer("attempts").default(0).notNull(),
		correctCount: integer("correct_count").default(0).notNull(),
		streak: integer("streak").default(0).notNull(),
		avgTimeMs: integer("avg_time_ms").default(0).notNull(),
		reviewInterval: integer("review_interval").default(1).notNull(),
		roundsUntilReview: integer("rounds_until_review").default(0).notNull(),
		weakSpot: boolean("weak_spot").default(false).notNull(),
		lastPracticedAt: timestamp("last_practiced_at", { withTimezone: true }),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.skillId] }),
		index("skill_state_userId_weakSpot_partial_idx")
			.on(table.userId)
			.where(sql`${table.weakSpot}`),
		index("skill_state_userId_roundsUntilReview_idx").on(
			table.userId,
			table.roundsUntilReview,
		),
		index("skill_state_skillId_idx").on(table.skillId),
		check(
			"skill_state_rating_check",
			sql`${table.rating} >= 1 AND ${table.rating} <= 5`,
		),
		check(
			"skill_state_mastery_check",
			sql`${table.mastery} >= 0 AND ${table.mastery} <= 1`,
		),
		check("skill_state_attempts_check", sql`${table.attempts} >= 0`),
		check(
			"skill_state_correct_check",
			sql`${table.correctCount} >= 0 AND ${table.correctCount} <= ${table.attempts}`,
		),
		check("skill_state_streak_check", sql`${table.streak} >= 0`),
		check("skill_state_avg_time_check", sql`${table.avgTimeMs} >= 0`),
		check(
			"skill_state_review_interval_check",
			sql`${table.reviewInterval} >= 1`,
		),
		check(
			"skill_state_rounds_until_review_check",
			sql`${table.roundsUntilReview} >= 0`,
		),
	],
);
