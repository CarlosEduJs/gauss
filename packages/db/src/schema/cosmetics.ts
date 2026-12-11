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

export const cosmeticItem = pgTable(
	"cosmetic_item",
	{
		code: text("code").primaryKey(),
		kind: text("kind").notNull(),
		name: text("name").notNull(),
		description: text("description"),
		svg: text("svg").notNull(),
		rarity: text("rarity").default("common").notNull(),
		priceSparks: integer("price_sparks").default(0).notNull(),
		unlockCriteria: jsonb("unlock_criteria")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		metadata: jsonb("metadata")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		enabled: boolean("enabled").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("cosmetic_item_kind_enabled_idx").on(table.kind, table.enabled),
		check(
			"cosmetic_item_kind_check",
			sql`${table.kind} IN ('avatar', 'badge', 'medal', 'frame', 'title', 'reward_icon', 'profile_background', 'rank')`,
		),
		check(
			"cosmetic_item_rarity_check",
			sql`${table.rarity} IN ('common', 'uncommon', 'rare', 'epic', 'legendary')`,
		),
		check("cosmetic_item_price_sparks_check", sql`${table.priceSparks} >= 0`),
	],
);

export const userCosmeticItem = pgTable(
	"user_cosmetic_item",
	{
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		itemCode: text("item_code")
			.notNull()
			.references(() => cosmeticItem.code, { onDelete: "cascade" }),
		source: text("source").notNull(),
		metadata: jsonb("metadata")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		unlockedAt: timestamp("unlocked_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.userId, table.itemCode] }),
		index("user_cosmetic_item_itemCode_idx").on(table.itemCode),
		check(
			"user_cosmetic_item_source_check",
			sql`${table.source} IN ('default', 'achievement', 'purchase', 'patent', 'admin', 'event')`,
		),
	],
);

export const rewardTransaction = pgTable(
	"reward_transaction",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		currency: text("currency").default("sparks").notNull(),
		amount: integer("amount").notNull(),
		reason: text("reason").notNull(),
		referenceId: text("reference_id"),
		metadata: jsonb("metadata")
			.$type<Record<string, unknown>>()
			.default(sql`'{}'::jsonb`)
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		index("reward_transaction_userId_createdAt_idx").on(
			table.userId,
			table.createdAt.desc(),
		),
		uniqueIndex("reward_transaction_idempotency_uq")
			.on(table.userId, table.currency, table.reason, table.referenceId)
			.where(sql`${table.referenceId} IS NOT NULL`),
		check(
			"reward_transaction_currency_check",
			sql`${table.currency} IN ('sparks', 'xp')`,
		),
		check("reward_transaction_amount_check", sql`${table.amount} <> 0`),
	],
);
