import "server-only";

import {
	type CosmeticKind,
	cosmeticItem,
	type DbContext,
	type EquipCosmeticsInput,
	equipCosmeticsTx,
	getPlayerOverview,
	getSkillStatesForSelectionTx,
	grantCosmeticItemTx,
	listCosmeticCatalog,
	listRewardTransactions,
	listUserCosmeticCodesTx,
	listUserCosmetics,
	type Patent,
	playerProfile,
	recordRewardTransactionTx,
	type Transaction,
	withDbContext,
} from "@gauss/db";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { ConflictError, NotFoundError, ValidationError } from "../errors";
import {
	getNextPatentDefinition,
	getPatentDefinition,
	PATENT_DEFINITIONS,
	resolvePatentWithoutRegression,
} from "./gamification-rules";

export * from "./gamification-rules";

export async function recalculatePatentTx(
	tx: Transaction,
	ctx: DbContext,
	currentPatent: Patent,
): Promise<{
	patent: Patent;
	promoted: boolean;
	overallMastery: number;
	unlockedRankItem: string | null;
}> {
	const userId = ctx.userId;
	if (!userId) {
		throw new ValidationError("Usuário não informado.");
	}

	const states = await getSkillStatesForSelectionTx(tx, ctx);
	const overallMastery =
		states.length > 0
			? states.reduce((acc, s) => acc + s.mastery, 0) / states.length
			: 0;

	const nextPatent = resolvePatentWithoutRegression(
		currentPatent,
		overallMastery,
	);
	const promoted = nextPatent !== currentPatent;

	if (promoted) {
		await tx
			.update(playerProfile)
			.set({ patent: nextPatent })
			.where(eq(playerProfile.userId, userId));
	}

	const def = getPatentDefinition(nextPatent);
	const granted = await grantCosmeticItemTx(tx, ctx, {
		itemCode: def.rankItemCode,
		source: "patent",
		metadata: { patent: nextPatent },
	});

	return {
		patent: nextPatent,
		promoted,
		overallMastery,
		unlockedRankItem: granted ? def.rankItemCode : null,
	};
}

export async function getGamificationProfile(ctx: DbContext) {
	const [overview, ownedCosmetics, catalog] = await Promise.all([
		getPlayerOverview(db, ctx),
		listUserCosmetics(db, ctx),
		listCosmeticCatalog(db, ctx),
	]);

	if (!overview) {
		throw new NotFoundError("Perfil do jogador não encontrado.");
	}

	const currentPatent = getPatentDefinition(overview.profile.patent);
	const nextPatent = getNextPatentDefinition(overview.profile.patent);
	const catalogByCode = new Map(catalog.map((item) => [item.code, item]));

	return {
		...overview,
		patentInfo: {
			current: currentPatent,
			next: nextPatent,
			all: PATENT_DEFINITIONS,
			emblemSvg: catalogByCode.get(currentPatent.rankItemCode)?.svg ?? null,
		},
		equipped: {
			avatar: overview.profile.selectedAvatarCode
				? (catalogByCode.get(overview.profile.selectedAvatarCode) ?? null)
				: null,
			frame: overview.profile.selectedFrameCode
				? (catalogByCode.get(overview.profile.selectedFrameCode) ?? null)
				: null,
			title: overview.profile.selectedTitleCode
				? (catalogByCode.get(overview.profile.selectedTitleCode) ?? null)
				: null,
			pinnedBadges: overview.profile.pinnedBadgeCodes
				.map((code) => catalogByCode.get(code))
				.filter((item): item is NonNullable<typeof item> => item !== undefined),
		},
		ownedCosmeticsCount: ownedCosmetics.length,
	};
}

export async function listCosmeticsCatalogWithOwnership(
	ctx: DbContext,
	input: { kind?: CosmeticKind } = {},
) {
	return withDbContext(db, ctx, async (tx) => {
		const [catalog, ownedCodes] = await Promise.all([
			listCosmeticCatalog(db, ctx, { kind: input.kind }),
			listUserCosmeticCodesTx(tx, ctx),
		]);

		return catalog.map((item) => ({
			...item,
			owned: ownedCodes.has(item.code),
		}));
	});
}

export async function equipPlayerCosmetics(
	ctx: DbContext,
	input: EquipCosmeticsInput,
) {
	return withDbContext(db, ctx, async (tx) => {
		try {
			await equipCosmeticsTx(tx, ctx, input);
		} catch (error) {
			throw new ValidationError(
				error instanceof Error
					? error.message
					: "Não foi possível equipar os cosméticos.",
			);
		}
	});
}

export async function purchaseCosmeticItem(
	ctx: DbContext,
	input: { itemCode: string },
) {
	const userId = ctx.userId;
	if (!userId) {
		throw new ValidationError("Usuário não informado.");
	}

	return withDbContext(db, ctx, async (tx) => {
		const [item] = await tx
			.select()
			.from(cosmeticItem)
			.where(
				and(
					eq(cosmeticItem.code, input.itemCode),
					eq(cosmeticItem.enabled, true),
				),
			)
			.limit(1);

		if (!item) {
			throw new NotFoundError("Item cosmético não encontrado.");
		}

		if (item.priceSparks <= 0) {
			throw new ValidationError(
				"Este item não está disponível para compra com Faíscas.",
			);
		}

		const ownedCodes = await listUserCosmeticCodesTx(tx, ctx);
		if (ownedCodes.has(item.code)) {
			throw new ConflictError("Você já possui este item.");
		}

		const [profile] = await tx
			.select({ sparksBalance: playerProfile.sparksBalance })
			.from(playerProfile)
			.where(eq(playerProfile.userId, userId))
			.limit(1);

		if (!profile) {
			throw new NotFoundError("Perfil não encontrado.");
		}

		if (profile.sparksBalance < item.priceSparks) {
			throw new ValidationError("Saldo de Faíscas insuficiente.");
		}

		const debited = await recordRewardTransactionTx(tx, ctx, {
			currency: "sparks",
			amount: -item.priceSparks,
			reason: "cosmetic_purchase",
			referenceId: `purchase:${item.code}`,
			metadata: { itemCode: item.code },
		});

		if (!debited) {
			throw new ConflictError("Compra já processada.");
		}

		await grantCosmeticItemTx(tx, ctx, {
			itemCode: item.code,
			source: "purchase",
			metadata: { priceSparks: item.priceSparks },
		});

		return {
			itemCode: item.code,
			sparksSpent: item.priceSparks,
			remainingSparks: profile.sparksBalance - item.priceSparks,
		};
	});
}

export async function listPlayerRewardHistory(
	ctx: DbContext,
	input: { cursor?: string; limit?: number; currency?: "sparks" | "xp" } = {},
) {
	return listRewardTransactions(db, ctx, input);
}
