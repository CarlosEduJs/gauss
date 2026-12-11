"use server";

import { toActionError, ValidationError } from "../errors";
import {
	finishTrainingSession,
	getNextExerciseForSession,
	getSessionState,
	startTrainingSession,
	submitExerciseAnswer,
} from "../services/gameplay";
import { requireDbContext } from "../session";
import type { ActionResult } from "../types";
import {
	nextExerciseSchema,
	sessionIdSchema,
	submitAnswerSchema,
} from "./schemas";

export async function startTrainingAction(): Promise<
	ActionResult<{ sessionId: string; seed: number }>
> {
	try {
		const ctx = await requireDbContext();
		const data = await startTrainingSession(ctx);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function getNextExerciseAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = nextExerciseSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Sessão inválida.");
		}
		const ctx = await requireDbContext();
		const data = await getNextExerciseForSession(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function submitAnswerAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = submitAnswerSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Resposta inválida.");
		}
		const ctx = await requireDbContext();
		const data = await submitExerciseAnswer(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function finishSessionAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = sessionIdSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Sessão inválida.");
		}
		const ctx = await requireDbContext();
		const data = await finishTrainingSession(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function getSessionStateAction(
	input: unknown,
): Promise<ActionResult<unknown>> {
	try {
		const parsed = sessionIdSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Sessão inválida.");
		}
		const ctx = await requireDbContext();
		const data = await getSessionState(ctx, parsed.data);
		return { ok: true, data };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
