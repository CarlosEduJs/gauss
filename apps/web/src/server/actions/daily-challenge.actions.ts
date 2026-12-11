"use server";

import { toActionError, ValidationError } from "../errors";
import {
	getDailyChallengeOverview,
	startDailyChallenge,
} from "../services/daily-challenge";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import { dailyChallengeDateSchema } from "./schemas";

export async function getDailyChallengeAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = dailyChallengeDateSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Data do desafio inválida.");
		}
		const ctx = await requireDbContext();
		const data = await getDailyChallengeOverview(ctx, parsed.data ?? {});
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function startDailyChallengeAction(): Promise<
	ActionResult<unknown>
> {
	try {
		const ctx = await requireDbContext();
		const data = await startDailyChallenge(ctx);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
