"use server";

import { toActionError, ValidationError } from "../errors";
import { createDuel, joinDuel, startDuel } from "../services/duels";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import { createDuelSchema, duelIdSchema } from "./schemas";

export async function createDuelAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = createDuelSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Duelo inválido.");
		}
		const ctx = await requireDbContext();
		const data = await createDuel(ctx, parsed.data ?? {});
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function joinDuelAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = duelIdSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Duelo inválido.");
		}
		const ctx = await requireDbContext();
		const data = await joinDuel(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function startDuelAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = duelIdSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Duelo inválido.");
		}
		const ctx = await requireDbContext();
		const data = await startDuel(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
