"use server";

import { toActionError, ValidationError } from "../errors";
import { completeTrackStep, startTrackStep } from "../services/tracks";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import { sessionIdSchema, startTrackStepSchema } from "./schemas";

export async function startTrackStepAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = startTrackStepSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Passo da trilha inválido.");
		}
		const ctx = await requireDbContext();
		const data = await startTrackStep(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function completeTrackStepAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = sessionIdSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Sessão inválida.");
		}
		const ctx = await requireDbContext();
		const data = await completeTrackStep(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
