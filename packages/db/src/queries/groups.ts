import { and, asc, desc, eq, lt, or, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import { groupMember, studyGroup } from "../schema";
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

export type GroupRole = "owner" | "admin" | "member";
export type GroupVisibility = "private" | "public";

export interface StudyGroupDTO {
	id: string;
	name: string;
	slug: string;
	ownerId: string;
	inviteCode: string;
	visibility: GroupVisibility;
	role: GroupRole | null;
	createdAt: Date;
}

export interface GroupMemberDTO {
	userId: string;
	name: string;
	handle: string | null;
	role: GroupRole;
	joinedAt: Date;
}

export interface GroupLeaderboardEntryDTO {
	rank: number;
	userId: string;
	name: string;
	handle: string | null;
	totalScore: number;
	sessionsCount: number;
}

export interface GroupSessionDTO {
	id: string;
	userId: string;
	userName: string;
	mode: "placement" | "trilha" | "treino" | "desafio_do_dia" | "duelo" | "sala";
	status: "active" | "finished" | "abandoned";
	score: number;
	correctCount: number;
	totalCount: number;
	startedAt: Date;
	finishedAt: Date | null;
}

export interface ListGroupScopedInput extends CursorPageInput {
	groupId: string;
}

export interface GetGroupLeaderboardInput extends OffsetPageInput {
	groupId: string;
}

export async function listUserGroups(
	db: Database,
	ctx: DbContext,
	input: CursorPageInput = {},
): Promise<CursorPageOutput<StudyGroupDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const membershipFilter = or(
			eq(studyGroup.ownerId, safeCtx.userId),
			eq(groupMember.userId, safeCtx.userId),
		);
		const cursorFilter = cursor
			? or(
					lt(studyGroup.createdAt, cursor.ts),
					and(
						eq(studyGroup.createdAt, cursor.ts),
						lt(studyGroup.id, cursor.id),
					),
				)
			: undefined;

		const rows = await tx
			.selectDistinct({
				id: studyGroup.id,
				name: studyGroup.name,
				slug: studyGroup.slug,
				ownerId: studyGroup.ownerId,
				inviteCode: studyGroup.inviteCode,
				visibility: studyGroup.visibility,
				role: groupMember.role,
				createdAt: studyGroup.createdAt,
			})
			.from(studyGroup)
			.leftJoin(
				groupMember,
				and(
					eq(groupMember.studyGroupId, studyGroup.id),
					eq(groupMember.userId, safeCtx.userId),
				),
			)
			.where(and(membershipFilter, cursorFilter))
			.orderBy(asc(studyGroup.name), desc(studyGroup.createdAt))
			.limit(limit + 1);

		const hasMore = rows.length > limit;
		const items = hasMore ? rows.slice(0, limit) : rows;
		const last = items[items.length - 1];

		return {
			items,
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.createdAt, last.id) : null,
		};
	});
}

export async function getGroupBySlug(
	db: Database,
	ctx: DbContext,
	input: { slug: string },
): Promise<StudyGroupDTO | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const [row] = await tx
			.select({
				id: studyGroup.id,
				name: studyGroup.name,
				slug: studyGroup.slug,
				ownerId: studyGroup.ownerId,
				inviteCode: studyGroup.inviteCode,
				visibility: studyGroup.visibility,
				role: groupMember.role,
				createdAt: studyGroup.createdAt,
			})
			.from(studyGroup)
			.leftJoin(
				groupMember,
				and(
					eq(groupMember.studyGroupId, studyGroup.id),
					eq(groupMember.userId, safeCtx.userId),
				),
			)
			.where(eq(studyGroup.slug, input.slug))
			.limit(1);

		return row ?? null;
	});
}

export async function getGroupByInviteCode(
	db: Database,
	ctx: DbContext,
	input: { inviteCode: string },
): Promise<Omit<StudyGroupDTO, "role"> | null> {
	const safeCtx = resolveUserContext(ctx);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.get_group_by_invite_code(${input.inviteCode})`,
		);
		const [row] = rowsFromExecute<{
			id: string;
			name: string;
			slug: string;
			owner_id: string;
			invite_code: string;
			visibility: GroupVisibility;
			created_at: Date;
		}>(result);

		if (!row) {
			return null;
		}

		return {
			id: row.id,
			name: row.name,
			slug: row.slug,
			ownerId: row.owner_id,
			inviteCode: row.invite_code,
			visibility: row.visibility,
			createdAt: row.created_at,
		};
	});
}

export async function listGroupMembers(
	db: Database,
	ctx: DbContext,
	input: ListGroupScopedInput,
): Promise<CursorPageOutput<GroupMemberDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.list_group_members(${input.groupId}::uuid, ${limit + 1}, ${cursor?.ts ?? null}, ${cursor?.id ?? null})`,
		);
		const rows = rowsFromExecute<{
			user_id: string;
			name: string;
			handle: string | null;
			role: GroupRole;
			joined_at: Date;
		}>(result);

		const hasMore = rows.length > limit;
		const page = hasMore ? rows.slice(0, limit) : rows;
		const last = page[page.length - 1];

		return {
			items: page.map((row) => ({
				userId: row.user_id,
				name: row.name,
				handle: row.handle,
				role: row.role,
				joinedAt: row.joined_at,
			})),
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.joined_at, last.user_id) : null,
		};
	});
}

export async function getGroupLeaderboard(
	db: Database,
	ctx: DbContext,
	input: GetGroupLeaderboardInput,
): Promise<GroupLeaderboardEntryDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const { limit, offset } = clampRankingPagination(input);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.get_group_leaderboard(${input.groupId}::uuid, ${limit}, ${offset})`,
		);
		const rows = rowsFromExecute<{
			user_id: string;
			name: string;
			handle: string | null;
			total_score: number;
			sessions_count: number;
		}>(result);

		return rows.map((row, index) => ({
			rank: offset + index + 1,
			userId: row.user_id,
			name: row.name,
			handle: row.handle,
			totalScore: row.total_score,
			sessionsCount: row.sessions_count,
		}));
	});
}

export async function listGroupSessions(
	db: Database,
	ctx: DbContext,
	input: ListGroupScopedInput,
): Promise<CursorPageOutput<GroupSessionDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.list_group_sessions(${input.groupId}::uuid, ${limit + 1}, ${cursor?.ts ?? null}, ${cursor?.id ?? null})`,
		);
		const rows = rowsFromExecute<{
			id: string;
			user_id: string;
			user_name: string;
			mode: GroupSessionDTO["mode"];
			status: GroupSessionDTO["status"];
			score: number;
			correct_count: number;
			total_count: number;
			started_at: Date;
			finished_at: Date | null;
		}>(result);

		const hasMore = rows.length > limit;
		const page = hasMore ? rows.slice(0, limit) : rows;
		const last = page[page.length - 1];

		return {
			items: page.map((row) => ({
				id: row.id,
				userId: row.user_id,
				userName: row.user_name,
				mode: row.mode,
				status: row.status,
				score: row.score,
				correctCount: row.correct_count,
				totalCount: row.total_count,
				startedAt: row.started_at,
				finishedAt: row.finished_at,
			})),
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.started_at, last.id) : null,
		};
	});
}

export interface PublicGroupSearchDTO {
	id: string;
	name: string;
	slug: string;
	visibility: GroupVisibility;
	createdAt: Date;
}

export async function searchPublicGroups(
	db: Database,
	ctx: DbContext,
	input: { query?: string; limit?: number; offset?: number } = {},
): Promise<PublicGroupSearchDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const { limit, offset } = clampRankingPagination(input);

	return withDbContext(db, safeCtx, async (tx) => {
		const result = await tx.execute(
			sql`select * from app_private.search_public_groups(${input.query ?? ""}, ${limit}, ${offset})`,
		);
		const rows = rowsFromExecute<{
			id: string;
			name: string;
			slug: string;
			visibility: GroupVisibility;
			created_at: Date;
		}>(result);

		return rows.map((row) => ({
			id: row.id,
			name: row.name,
			slug: row.slug,
			visibility: row.visibility,
			createdAt: row.created_at,
		}));
	});
}

export async function createStudyGroupTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		name: string;
		slug: string;
		inviteCode: string;
		visibility: GroupVisibility;
	},
): Promise<Omit<StudyGroupDTO, "role">> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.insert(studyGroup)
		.values({
			name: input.name,
			slug: input.slug,
			inviteCode: input.inviteCode,
			visibility: input.visibility,
			ownerId: safeCtx.userId,
		})
		.returning();

	if (!row) {
		throw new Error("Falha ao criar grupo de estudos.");
	}

	return {
		id: row.id,
		name: row.name,
		slug: row.slug,
		ownerId: row.ownerId,
		inviteCode: row.inviteCode,
		visibility: row.visibility,
		createdAt: row.createdAt,
	};
}

export async function insertGroupMemberTx(
	tx: Transaction,
	ctx: DbContext,
	input: { groupId: string; role: GroupRole },
): Promise<void> {
	const safeCtx = resolveUserContext(ctx);
	await tx
		.insert(groupMember)
		.values({
			studyGroupId: input.groupId,
			userId: safeCtx.userId,
			role: input.role,
		})
		.onConflictDoNothing();
}

export async function getGroupByIdTx(
	tx: Transaction,
	ctx: DbContext,
	input: { groupId: string },
): Promise<StudyGroupDTO | null> {
	const safeCtx = resolveUserContext(ctx);
	const [row] = await tx
		.select({
			id: studyGroup.id,
			name: studyGroup.name,
			slug: studyGroup.slug,
			ownerId: studyGroup.ownerId,
			inviteCode: studyGroup.inviteCode,
			visibility: studyGroup.visibility,
			role: groupMember.role,
			createdAt: studyGroup.createdAt,
		})
		.from(studyGroup)
		.leftJoin(
			groupMember,
			and(
				eq(groupMember.studyGroupId, studyGroup.id),
				eq(groupMember.userId, safeCtx.userId),
			),
		)
		.where(eq(studyGroup.id, input.groupId))
		.limit(1);

	return row ?? null;
}

export async function joinGroupTx(
	tx: Transaction,
	ctx: DbContext,
	input: { inviteCode: string },
): Promise<string | null> {
	resolveUserContext(ctx);
	const result = await tx.execute(
		sql`select app_private.join_group(${input.inviteCode}) as group_id`,
	);
	const [row] = rowsFromExecute<{ group_id: string | null }>(result);
	return row?.group_id ?? null;
}
