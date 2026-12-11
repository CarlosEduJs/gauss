import type { DbContext } from "../index";

export interface CursorPageInput {
	cursor?: string;
	limit?: number;
}

export interface CursorPageOutput<T> {
	items: T[];
	nextCursor: string | null;
}

export interface OffsetPageInput {
	limit?: number;
	offset?: number;
}

export interface TimeCursor {
	ts: string;
	id: string;
}

export function requireUserId(ctx: DbContext): string {
	if (!ctx.userId || ctx.userId.trim() === "") {
		throw new Error("Contexto de usuário autenticado (userId) é obrigatório.");
	}
	return ctx.userId;
}

export function resolveUserContext(ctx: DbContext): {
	userId: string;
	role: "user" | "admin";
} {
	const userId = requireUserId(ctx);
	const role = ctx.role === "admin" ? "admin" : "user";
	return { userId, role };
}

export function rowsFromExecute<T>(result: unknown): T[] {
	const results = Array.isArray(result) ? result : [result];
	const first = results[0] as { rows?: unknown[] } | undefined;
	return (first?.rows ?? []) as T[];
}

export function clampCursorLimit(limit?: number): number {
	if (limit === undefined || !Number.isFinite(limit)) {
		return 20;
	}
	return Math.min(100, Math.max(1, Math.trunc(limit)));
}

export function clampRankingPagination(input?: OffsetPageInput): {
	limit: number;
	offset: number;
} {
	const rawLimit = input?.limit;
	const rawOffset = input?.offset;
	const limit =
		rawLimit === undefined || !Number.isFinite(rawLimit)
			? 50
			: Math.min(200, Math.max(1, Math.trunc(rawLimit)));
	const offset =
		rawOffset === undefined || !Number.isFinite(rawOffset)
			? 0
			: Math.max(0, Math.trunc(rawOffset));
	return { limit, offset };
}

export function encodeTimeCursor(ts: Date, id: string): string {
	const payload: TimeCursor = { ts: ts.toISOString(), id };
	return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeTimeCursor(cursor?: string): {
	ts: Date;
	id: string;
} | null {
	if (!cursor || cursor.trim() === "") {
		return null;
	}
	try {
		const decoded = JSON.parse(
			Buffer.from(cursor, "base64url").toString("utf8"),
		) as Partial<TimeCursor>;
		if (typeof decoded.ts !== "string" || typeof decoded.id !== "string") {
			return null;
		}
		const ts = new Date(decoded.ts);
		if (Number.isNaN(ts.getTime())) {
			return null;
		}
		return { ts, id: decoded.id };
	} catch {
		return null;
	}
}
