import { sql } from "drizzle-orm";
import {
	check,
	integer,
	pgTable,
	primaryKey,
	real,
	text,
	timestamp,
} from "drizzle-orm/pg-core";

import { levelEnum } from "./enums";

export const generatorStat = pgTable(
	"generator_stat",
	{
		generatorId: text("generator_id").notNull(),
		level: levelEnum("level").notNull(),
		attempts: integer("attempts").default(0).notNull(),
		correctCount: integer("correct_count").default(0).notNull(),
		avgTimeMs: real("avg_time_ms").default(0).notNull(),
		avgDifficulty: real("avg_difficulty").default(0).notNull(),
		accuracy: real("accuracy").default(0).notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.generatorId, table.level] }),
		check("generator_stat_attempts_check", sql`${table.attempts} >= 0`),
		check(
			"generator_stat_correct_check",
			sql`${table.correctCount} >= 0 AND ${table.correctCount} <= ${table.attempts}`,
		),
		check("generator_stat_time_check", sql`${table.avgTimeMs} >= 0`),
		check(
			"generator_stat_difficulty_check",
			sql`${table.avgDifficulty} >= 0 AND ${table.avgDifficulty} <= 5`,
		),
		check(
			"generator_stat_accuracy_check",
			sql`${table.accuracy} >= 0 AND ${table.accuracy} <= 1`,
		),
	],
);
