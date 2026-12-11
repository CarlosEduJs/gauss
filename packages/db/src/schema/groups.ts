import { sql } from "drizzle-orm";
import {
	index,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { groupRoleEnum, groupVisibilityEnum } from "./enums";

export const studyGroup = pgTable(
	"study_group",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		name: text("name").notNull(),
		slug: text("slug").notNull().unique(),
		ownerId: text("owner_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		inviteCode: text("invite_code").notNull().unique(),
		visibility: groupVisibilityEnum("visibility").default("private").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => /* @__PURE__ */ new Date())
			.notNull(),
	},
	(table) => [
		index("study_group_ownerId_idx").on(table.ownerId),
		index("study_group_visibility_idx")
			.on(table.visibility)
			.where(sql`${table.visibility} = 'public'`),
	],
);

export const groupMember = pgTable(
	"group_member",
	{
		studyGroupId: uuid("study_group_id")
			.notNull()
			.references(() => studyGroup.id, { onDelete: "cascade" }),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		role: groupRoleEnum("role").default("member").notNull(),
		joinedAt: timestamp("joined_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(table) => [
		primaryKey({ columns: [table.studyGroupId, table.userId] }),
		index("group_member_userId_idx").on(table.userId),
		index("group_member_studyGroupId_role_idx").on(
			table.studyGroupId,
			table.role,
		),
	],
);
