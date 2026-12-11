import "server-only";

import { randomBytes } from "node:crypto";

import {
	type CursorPageInput,
	createStudyGroupTx,
	type DbContext,
	getGroupByIdTx,
	getGroupByInviteCode,
	getGroupBySlug,
	getGroupLeaderboard,
	insertGroupMemberTx,
	joinGroupTx,
	listGroupMembers,
	listGroupSessions,
	listUserGroups,
	type OffsetPageInput,
	searchPublicGroups,
	withDbContext,
} from "@gauss/db";

import { db } from "../db";
import { ConflictError, NotFoundError, ValidationError } from "../errors";

function randomToken(length: number): string {
	return randomBytes(Math.ceil(length * 0.75))
		.toString("base64url")
		.replaceAll("-", "")
		.replaceAll("_", "")
		.slice(0, length)
		.toLowerCase();
}

function slugify(name: string): string {
	const base = name
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40);
	return base.length > 0 ? base : "grupo";
}

export async function listGroups(ctx: DbContext, input: CursorPageInput = {}) {
	return listUserGroups(db, ctx, input);
}

export async function getGroup(ctx: DbContext, input: { slug: string }) {
	return getGroupBySlug(db, ctx, input);
}

export async function getGroupByCode(
	ctx: DbContext,
	input: { inviteCode: string },
) {
	return getGroupByInviteCode(db, ctx, input);
}

export async function listGroupMembersForUser(
	ctx: DbContext,
	input: { groupId: string; cursor?: string; limit?: number },
) {
	return listGroupMembers(db, ctx, input);
}

export async function listGroupSessionsForUser(
	ctx: DbContext,
	input: { groupId: string; cursor?: string; limit?: number },
) {
	return listGroupSessions(db, ctx, input);
}

export async function getGroupRanking(
	ctx: DbContext,
	input: { groupId: string; limit?: number; offset?: number },
) {
	return getGroupLeaderboard(db, ctx, input);
}

export async function searchGroups(
	ctx: DbContext,
	input: { query?: string; limit?: number; offset?: number } = {},
) {
	return searchPublicGroups(db, ctx, input);
}

export async function createGroup(
	ctx: DbContext,
	input: {
		name: string;
		visibility?: "private" | "public";
	},
) {
	const name = input.name.trim();
	if (name.length < 3) {
		throw new ValidationError("Nome do grupo muito curto.");
	}

	const suffix = randomToken(6);
	const slug = `${slugify(name)}-${suffix}`;
	const inviteCode = randomToken(10);

	return withDbContext(db, ctx, async (tx) => {
		const group = await createStudyGroupTx(tx, ctx, {
			name,
			slug,
			inviteCode,
			visibility: input.visibility ?? "private",
		});
		await insertGroupMemberTx(tx, ctx, {
			groupId: group.id,
			role: "owner",
		});
		return { ...group, role: "owner" as const };
	});
}

export async function joinGroup(ctx: DbContext, input: { inviteCode: string }) {
	const inviteCode = input.inviteCode.trim();
	if (inviteCode.length === 0) {
		throw new ValidationError("Código de convite inválido.");
	}

	return withDbContext(db, ctx, async (tx) => {
		const groupId = await joinGroupTx(tx, ctx, { inviteCode });
		if (!groupId) {
			throw new NotFoundError("Grupo não encontrado para este convite.");
		}

		const group = await getGroupByIdTx(tx, ctx, { groupId });
		if (!group) {
			throw new ConflictError("Não foi possível entrar no grupo.");
		}
		return group;
	});
}

export async function getGroupOverview(
	ctx: DbContext,
	input: { slug: string },
) {
	const group = await getGroupBySlug(db, ctx, input);
	if (!group) {
		throw new NotFoundError("Grupo não encontrado.");
	}

	const [members, sessions, leaderboard] = await Promise.all([
		listGroupMembers(db, ctx, { groupId: group.id, limit: 20 }),
		listGroupSessions(db, ctx, { groupId: group.id, limit: 20 }),
		getGroupLeaderboard(db, ctx, { groupId: group.id, limit: 20 }),
	]);

	return { group, members, sessions, leaderboard };
}

export type GroupOverviewInput = { slug: string } & OffsetPageInput;
