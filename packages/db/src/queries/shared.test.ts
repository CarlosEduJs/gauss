import { describe, expect, test } from "bun:test";

import {
	clampCursorLimit,
	clampRankingPagination,
	decodeTimeCursor,
	encodeTimeCursor,
	requireUserId,
	resolveUserContext,
} from "./shared";

describe("helpers de queries do banco", () => {
	test("valida userId e resolve role com segurança", () => {
		expect(() => requireUserId({})).toThrow();
		expect(() => requireUserId({ userId: "   " })).toThrow();
		expect(requireUserId({ userId: "usr_123" })).toBe("usr_123");

		expect(resolveUserContext({ userId: "usr_123" })).toEqual({
			userId: "usr_123",
			role: "user",
		});
		expect(resolveUserContext({ userId: "usr_123", role: "anon" })).toEqual({
			userId: "usr_123",
			role: "user",
		});
		expect(resolveUserContext({ userId: "usr_123", role: "admin" })).toEqual({
			userId: "usr_123",
			role: "admin",
		});
	});

	test("limita paginação por cursor e ranking", () => {
		expect(clampCursorLimit()).toBe(20);
		expect(clampCursorLimit(0)).toBe(1);
		expect(clampCursorLimit(500)).toBe(100);

		expect(clampRankingPagination()).toEqual({ limit: 50, offset: 0 });
		expect(clampRankingPagination({ limit: 500, offset: -5 })).toEqual({
			limit: 200,
			offset: 0,
		});
	});

	test("codifica e decodifica cursor temporal com segurança", () => {
		const ts = new Date("2026-12-07T18:00:00.000Z");
		const token = encodeTimeCursor(ts, "id_abc");
		const decoded = decodeTimeCursor(token);
		expect(decoded).not.toBeNull();
		expect(decoded?.ts.toISOString()).toBe(ts.toISOString());
		expect(decoded?.id).toBe("id_abc");

		expect(decodeTimeCursor("invalido!!!")).toBeNull();
		expect(decodeTimeCursor(undefined)).toBeNull();
	});
});
