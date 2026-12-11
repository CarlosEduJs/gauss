import { sql } from "drizzle-orm";
import {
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

export const achievement = pgTable(
	"achievement",
	{
		code: text("code").primaryKey(),
		name: text("name").notNull(),
		description: text("description"),
		criteria: jsonb("criteria")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		points: integer("points").default(0).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [check("achievement_points_check", sql`${table.points} >= 0`)],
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
