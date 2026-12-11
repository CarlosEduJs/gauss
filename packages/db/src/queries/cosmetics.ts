import { and, asc, desc, eq, inArray, lt, or, sql } from "drizzle-orm";

import {
	type Database,
	type DbContext,
	type Transaction,
	withDbContext,
} from "../index";
import {
	cosmeticItem,
	playerProfile,
	rewardTransaction,
	userCosmeticItem,
} from "../schema";
import {
	type CursorPageInput,
	type CursorPageOutput,
	clampCursorLimit,
	decodeTimeCursor,
	encodeTimeCursor,
	resolveUserContext,
} from "./shared";

export type CosmeticKind =
	| "avatar"
	| "badge"
	| "medal"
	| "frame"
	| "title"
	| "reward_icon"
	| "profile_background"
	| "rank";

export interface CosmeticItemDTO {
	code: string;
	kind: string;
	name: string;
	description: string | null;
	svg: string;
	rarity: string;
	priceSparks: number;
	unlockCriteria: Record<string, unknown>;
	metadata: Record<string, unknown>;
	enabled: boolean;
}

export interface UserCosmeticItemDTO extends CosmeticItemDTO {
	source: string;
	unlockedAt: Date;
	unlockMetadata: Record<string, unknown>;
}

export interface RewardTransactionDTO {
	id: string;
	currency: string;
	amount: number;
	reason: string;
	referenceId: string | null;
	metadata: Record<string, unknown>;
	createdAt: Date;
}

export interface ListCosmeticCatalogInput {
	kind?: CosmeticKind;
	enabledOnly?: boolean;
}

export interface EquipCosmeticsInput {
	selectedAvatarCode?: string | null;
	selectedFrameCode?: string | null;
	selectedTitleCode?: string | null;
	pinnedBadgeCodes?: string[];
}

export async function listCosmeticCatalogTx(
	tx: Transaction,
	input: ListCosmeticCatalogInput = {},
): Promise<CosmeticItemDTO[]> {
	const conditions = [];
	if (input.kind) {
		conditions.push(eq(cosmeticItem.kind, input.kind));
	}
	if (input.enabledOnly ?? true) {
		conditions.push(eq(cosmeticItem.enabled, true));
	}

	const rows = await tx
		.select({
			code: cosmeticItem.code,
			kind: cosmeticItem.kind,
			name: cosmeticItem.name,
			description: cosmeticItem.description,
			svg: cosmeticItem.svg,
			rarity: cosmeticItem.rarity,
			priceSparks: cosmeticItem.priceSparks,
			unlockCriteria: cosmeticItem.unlockCriteria,
			metadata: cosmeticItem.metadata,
			enabled: cosmeticItem.enabled,
		})
		.from(cosmeticItem)
		.where(conditions.length > 0 ? and(...conditions) : undefined)
		.orderBy(asc(cosmeticItem.kind), asc(cosmeticItem.code));

	return rows.map((row) => ({
		...row,
		unlockCriteria: row.unlockCriteria ?? {},
		metadata: row.metadata ?? {},
	}));
}

export async function listCosmeticCatalog(
	db: Database,
	ctx: DbContext,
	input: ListCosmeticCatalogInput = {},
): Promise<CosmeticItemDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) =>
		listCosmeticCatalogTx(tx, input),
	);
}

export async function listUserCosmeticCodesTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<Set<string>> {
	const safeCtx = resolveUserContext(ctx);
	const rows = await tx
		.select({ itemCode: userCosmeticItem.itemCode })
		.from(userCosmeticItem)
		.where(eq(userCosmeticItem.userId, safeCtx.userId));

	return new Set(rows.map((row) => row.itemCode));
}

export async function listUserCosmeticsTx(
	tx: Transaction,
	ctx: DbContext,
	input: { kind?: CosmeticKind } = {},
): Promise<UserCosmeticItemDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	const conditions = [eq(userCosmeticItem.userId, safeCtx.userId)];
	if (input.kind) {
		conditions.push(eq(cosmeticItem.kind, input.kind));
	}

	const rows = await tx
		.select({
			code: cosmeticItem.code,
			kind: cosmeticItem.kind,
			name: cosmeticItem.name,
			description: cosmeticItem.description,
			svg: cosmeticItem.svg,
			rarity: cosmeticItem.rarity,
			priceSparks: cosmeticItem.priceSparks,
			unlockCriteria: cosmeticItem.unlockCriteria,
			metadata: cosmeticItem.metadata,
			enabled: cosmeticItem.enabled,
			source: userCosmeticItem.source,
			unlockedAt: userCosmeticItem.unlockedAt,
			unlockMetadata: userCosmeticItem.metadata,
		})
		.from(userCosmeticItem)
		.innerJoin(cosmeticItem, eq(cosmeticItem.code, userCosmeticItem.itemCode))
		.where(and(...conditions))
		.orderBy(desc(userCosmeticItem.unlockedAt), asc(cosmeticItem.code));

	return rows.map((row) => ({
		...row,
		unlockCriteria: row.unlockCriteria ?? {},
		metadata: row.metadata ?? {},
		unlockMetadata: row.unlockMetadata ?? {},
	}));
}

export async function listUserCosmetics(
	db: Database,
	ctx: DbContext,
	input: { kind?: CosmeticKind } = {},
): Promise<UserCosmeticItemDTO[]> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) =>
		listUserCosmeticsTx(tx, safeCtx, input),
	);
}

export async function grantCosmeticItemTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		itemCode: string;
		source:
			| "default"
			| "achievement"
			| "purchase"
			| "patent"
			| "admin"
			| "event";
		metadata?: Record<string, unknown>;
	},
): Promise<boolean> {
	const safeCtx = resolveUserContext(ctx);
	const metadataJson = JSON.stringify(input.metadata ?? {});
	const result = await tx.execute(
		sql`select app_private.grant_cosmetic_item_self(${safeCtx.userId}, ${input.itemCode}, ${input.source}, ${metadataJson}::jsonb) as granted`,
	);
	const results = Array.isArray(result) ? result : [result];
	const rows = results[0]?.rows as { granted: boolean }[] | undefined;
	return rows?.[0]?.granted ?? false;
}

export async function grantDefaultCosmeticsTx(
	tx: Transaction,
	ctx: DbContext,
): Promise<string[]> {
	const safeCtx = resolveUserContext(ctx);
	const defaults = await tx
		.select({ code: cosmeticItem.code })
		.from(cosmeticItem)
		.where(
			and(
				eq(cosmeticItem.enabled, true),
				sql`${cosmeticItem.unlockCriteria}->>'type' = 'default'`,
			),
		);

	const granted: string[] = [];
	for (const item of defaults) {
		const wasGranted = await grantCosmeticItemTx(tx, safeCtx, {
			itemCode: item.code,
			source: "default",
		});
		if (wasGranted) {
			granted.push(item.code);
		}
	}
	return granted;
}

export async function recordRewardTransactionTx(
	tx: Transaction,
	ctx: DbContext,
	input: {
		currency: "sparks" | "xp";
		amount: number;
		reason: string;
		referenceId?: string | null;
		metadata?: Record<string, unknown>;
	},
): Promise<boolean> {
	const safeCtx = resolveUserContext(ctx);
	const metadataJson = JSON.stringify(input.metadata ?? {});
	const referenceId = input.referenceId ?? null;
	const result = await tx.execute(
		sql`select app_private.record_reward_transaction_self(${safeCtx.userId}, ${input.currency}, ${input.amount}, ${input.reason}, ${referenceId}, ${metadataJson}::jsonb) as recorded`,
	);
	const results = Array.isArray(result) ? result : [result];
	const rows = results[0]?.rows as { recorded: boolean }[] | undefined;
	return rows?.[0]?.recorded ?? false;
}

export async function listRewardTransactions(
	db: Database,
	ctx: DbContext,
	input: CursorPageInput & { currency?: "sparks" | "xp" } = {},
): Promise<CursorPageOutput<RewardTransactionDTO>> {
	const safeCtx = resolveUserContext(ctx);
	const limit = clampCursorLimit(input.limit);
	const cursor = decodeTimeCursor(input.cursor);

	return withDbContext(db, safeCtx, async (tx) => {
		const conditions = [eq(rewardTransaction.userId, safeCtx.userId)];
		if (input.currency) {
			conditions.push(eq(rewardTransaction.currency, input.currency));
		}
		if (cursor) {
			const cursorCondition = or(
				lt(rewardTransaction.createdAt, cursor.ts),
				and(
					eq(rewardTransaction.createdAt, cursor.ts),
					lt(rewardTransaction.id, cursor.id),
				),
			);
			if (cursorCondition) {
				conditions.push(cursorCondition);
			}
		}

		const rows = await tx
			.select({
				id: rewardTransaction.id,
				currency: rewardTransaction.currency,
				amount: rewardTransaction.amount,
				reason: rewardTransaction.reason,
				referenceId: rewardTransaction.referenceId,
				metadata: rewardTransaction.metadata,
				createdAt: rewardTransaction.createdAt,
			})
			.from(rewardTransaction)
			.where(and(...conditions))
			.orderBy(desc(rewardTransaction.createdAt), desc(rewardTransaction.id))
			.limit(limit + 1);

		const hasMore = rows.length > limit;
		const items = (hasMore ? rows.slice(0, limit) : rows).map((row) => ({
			...row,
			metadata: row.metadata ?? {},
		}));
		const last = items[items.length - 1];

		return {
			items,
			nextCursor:
				hasMore && last ? encodeTimeCursor(last.createdAt, last.id) : null,
		};
	});
}

export async function equipCosmeticsTx(
	tx: Transaction,
	ctx: DbContext,
	input: EquipCosmeticsInput,
): Promise<void> {
	const safeCtx = resolveUserContext(ctx);
	const requestedCodes = new Set<string>();
	if (input.selectedAvatarCode) requestedCodes.add(input.selectedAvatarCode);
	if (input.selectedFrameCode) requestedCodes.add(input.selectedFrameCode);
	if (input.selectedTitleCode) requestedCodes.add(input.selectedTitleCode);
	for (const code of input.pinnedBadgeCodes ?? []) {
		requestedCodes.add(code);
	}

	if (input.pinnedBadgeCodes && input.pinnedBadgeCodes.length > 3) {
		throw new Error("Máximo de 3 emblemas fixados permitido.");
	}

	if (requestedCodes.size > 0) {
		const codeList = [...requestedCodes];
		const ownedRows = await tx
			.select({
				code: cosmeticItem.code,
				kind: cosmeticItem.kind,
			})
			.from(userCosmeticItem)
			.innerJoin(cosmeticItem, eq(cosmeticItem.code, userCosmeticItem.itemCode))
			.where(
				and(
					eq(userCosmeticItem.userId, safeCtx.userId),
					inArray(userCosmeticItem.itemCode, codeList),
				),
			);

		const kindByCode = new Map(ownedRows.map((r) => [r.code, r.kind]));
		for (const code of codeList) {
			if (!kindByCode.has(code)) {
				throw new Error(`Item cosmético não desbloqueado: ${code}`);
			}
		}

		if (
			input.selectedAvatarCode &&
			kindByCode.get(input.selectedAvatarCode) !== "avatar"
		) {
			throw new Error("Item selecionado para avatar não é do tipo avatar.");
		}
		if (
			input.selectedFrameCode &&
			kindByCode.get(input.selectedFrameCode) !== "frame"
		) {
			throw new Error("Item selecionado para moldura não é do tipo frame.");
		}
		if (
			input.selectedTitleCode &&
			kindByCode.get(input.selectedTitleCode) !== "title"
		) {
			throw new Error("Item selecionado para título não é do tipo title.");
		}
		for (const badgeCode of input.pinnedBadgeCodes ?? []) {
			if (kindByCode.get(badgeCode) !== "badge") {
				throw new Error("Item fixado deve ser do tipo badge.");
			}
		}
	}

	const updates: Partial<typeof playerProfile.$inferInsert> = {};
	if (input.selectedAvatarCode !== undefined) {
		updates.selectedAvatarCode = input.selectedAvatarCode;
	}
	if (input.selectedFrameCode !== undefined) {
		updates.selectedFrameCode = input.selectedFrameCode;
	}
	if (input.selectedTitleCode !== undefined) {
		updates.selectedTitleCode = input.selectedTitleCode;
	}
	if (input.pinnedBadgeCodes !== undefined) {
		updates.pinnedBadgeCodes = [...new Set(input.pinnedBadgeCodes)].slice(0, 3);
	}

	if (Object.keys(updates).length === 0) {
		return;
	}

	await tx
		.update(playerProfile)
		.set(updates)
		.where(eq(playerProfile.userId, safeCtx.userId));
}

export async function equipCosmetics(
	db: Database,
	ctx: DbContext,
	input: EquipCosmeticsInput,
): Promise<void> {
	const safeCtx = resolveUserContext(ctx);
	return withDbContext(db, safeCtx, async (tx) =>
		equipCosmeticsTx(tx, safeCtx, input),
	);
}
