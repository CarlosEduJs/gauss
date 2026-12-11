"use server";

import { toActionError, ValidationError } from "../errors";
import { createGroup, joinGroup } from "../services/groups";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import { createGroupSchema, joinGroupSchema } from "./schemas";

export async function createGroupAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = createGroupSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Grupo inválido.");
		}
		const ctx = await requireDbContext();
		const data = await createGroup(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function joinGroupAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = joinGroupSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código de convite inválido.");
		}
		const ctx = await requireDbContext();
		const data = await joinGroup(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
