"use server";

import { toActionError, ValidationError } from "../errors";
import {
	equipPlayerCosmetics,
	purchaseCosmeticItem,
} from "../services/gamification";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import { equipCosmeticsSchema, purchaseCosmeticSchema } from "./schemas";

export async function equipCosmeticsAction(
	input: unknown,
): Promise<ActionResult<{ equipped: true }>> {
	try {
		const parsed = equipCosmeticsSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Seleção de cosméticos inválida.");
		}
		const ctx = await requireDbContext();
		await equipPlayerCosmetics(ctx, parsed.data);
		return { ok: true, data: { equipped: true } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function purchaseCosmeticAction(input: unknown): Promise<
	ActionResult<{
		itemCode: string;
		sparksSpent: number;
		remainingSparks: number;
	}>
> {
	try {
		const parsed = purchaseCosmeticSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Item cosmético inválido.");
		}
		const ctx = await requireDbContext();
		const data = await purchaseCosmeticItem(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
