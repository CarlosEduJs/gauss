import "server-only";

import { httpStatusForError, toActionError } from "./errors";

export function jsonError(error: unknown): Response {
	return Response.json(
		{ error: toActionError(error) },
		{ status: httpStatusForError(error) },
	);
}

export function parseIntegerParam(
	value: string | null,
	fallback: number,
	options: { min?: number; max?: number } = {},
): number {
	if (value === null || value.trim() === "") {
		return fallback;
	}
	const parsed = Number(value);
	if (!Number.isFinite(parsed)) {
		return fallback;
	}
	const min = options.min ?? Number.NEGATIVE_INFINITY;
	const max = options.max ?? Number.POSITIVE_INFINITY;
	return Math.min(max, Math.max(min, Math.trunc(parsed)));
}

export function optionalParam(value: string | null): string | undefined {
	if (value === null) {
		return undefined;
	}
	const trimmed = value.trim();
	return trimmed === "" ? undefined : trimmed;
}
