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
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { levelEnum, trackStepKindEnum } from "./enums";

export const track = pgTable(
	"track",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		skillId: text("skill_id"),
		slug: text("slug").notNull().unique(),
		title: text("title").notNull(),
		description: text("description"),
		orderIndex: integer("order_index").default(0).notNull(),
		published: boolean("published").default(false).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		index("track_skillId_idx").on(table.skillId),
		index("track_published_order_idx").on(table.published, table.orderIndex),
		check("track_order_index_check", sql`${table.orderIndex} >= 0`),
	],
);

export const trackStep = pgTable(
	"track_step",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		trackId: uuid("track_id")
			.notNull()
			.references(() => track.id, { onDelete: "cascade" }),
		stepIndex: integer("step_index").notNull(),
		kind: trackStepKindEnum("kind").notNull(),
		skillId: text("skill_id"),
		targetLevel: levelEnum("target_level").notNull(),
		config: jsonb("config")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		uniqueIndex("track_step_track_step_unique").on(
			table.trackId,
			table.stepIndex,
		),
		index("track_step_skillId_idx").on(table.skillId),
		check("track_step_step_index_check", sql`${table.stepIndex} >= 0`),
	],
);

export const userTrackProgress = pgTable(
	"user_track_progress",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		trackId: uuid("track_id")
			.notNull()
			.references(() => track.id, { onDelete: "cascade" }),
		currentStepIndex: integer("current_step_index").default(0).notNull(),
		unlockedAt: timestamp("unlocked_at", { withTimezone: true }),
		completedAt: timestamp("completed_at", { withTimezone: true }),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.trackId] }),
		index("user_track_progress_trackId_idx").on(table.trackId),
		check(
			"user_track_progress_step_check",
			sql`${table.currentStepIndex} >= 0`,
		),
	],
);
