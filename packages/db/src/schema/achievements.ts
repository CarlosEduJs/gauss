import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { cosmeticItem } from "./cosmetics";

export const achievement = pgTable(
	"achievement",
	{
		code: text("code").primaryKey(),
		name: text("name").notNull(),
		description: text("description"),
		category: text("category").default("progress").notNull(),
		tier: text("tier"),
		iconCode: text("icon_code").references(() => cosmeticItem.code, {
			onDelete: "set null",
		}),
		rarity: text("rarity").default("common").notNull(),
		hidden: boolean("hidden").default(false).notNull(),
		criteria: jsonb("criteria")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		points: integer("points").default(0).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		check("achievement_points_check", sql`${table.points} >= 0`),
		check(
			"achievement_tier_check",
			sql`${table.tier} IS NULL OR ${table.tier} IN ('bronze', 'silver', 'gold')`,
		),
		check(
			"achievement_rarity_check",
			sql`${table.rarity} IN ('common', 'uncommon', 'rare', 'epic', 'legendary')`,
		),
	],
);

export const userAchievement = pgTable(
	"user_achievement",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		achievementCode: text("achievement_code")
			.notNull()
			.references(() => achievement.code, { onDelete: "cascade" }),
		earnedAt: timestamp("earned_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		metadata: jsonb("metadata")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.achievementCode] }),
		index("user_achievement_achievementCode_idx").on(table.achievementCode),
	],
);
