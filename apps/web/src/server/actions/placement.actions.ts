"use server";

import { toActionError, ValidationError } from "../errors";
import {
	completePlacement,
	startPlacementSession,
} from "../services/onboarding";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import { completePlacementSchema } from "./schemas";

export async function startPlacementAction(): Promise<
	ActionResult<{ sessionId: string; exercises: unknown[] }>
> {
	try {
		const ctx = await requireDbContext();
		const data = await startPlacementSession(ctx);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function completePlacementAction(input: unknown): Promise<
	ActionResult<{
		correctCount: number;
		totalCount: number;
		unlockedAchievements: string[];
	}>
> {
	try {
		const parsed = completePlacementSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Respostas de nivelamento inválidas.");
		}
		const ctx = await requireDbContext();
		const data = await completePlacement(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
