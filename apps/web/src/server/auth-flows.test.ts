import { describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { isPlaceholderEmail } from "@gauss/auth";
import { anonymousAccountGuards } from "@gauss/auth/anonymous-guards";
import {
	hashRecoveryCode,
	normalizeRecoveryCode,
	recoveryCodes,
} from "@gauss/auth/recovery-codes";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { anonymous, twoFactor } from "better-auth/plugins";

function createTestAuth() {
	return betterAuth({
		database: memoryAdapter({
			user: [],
			session: [],
			account: [],
			verification: [],
			twoFactor: [],
			passkey: [],
			recoveryCode: [],
		}),
		secret: randomBytes(32).toString("hex"),
		baseURL: "http://localhost:3001",
		plugins: [
			anonymous(),
			anonymousAccountGuards(),
			twoFactor({ issuer: "Gauss", allowPasswordless: true }),
			recoveryCodes(),
		],
	});
}

type TestAuth = ReturnType<typeof createTestAuth>;

function cookieFrom(response: Response): string {
	return (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

function headersWith(cookie: string): Headers {
	return new Headers({ cookie });
}

async function signInAnonymous(auth: TestAuth) {
	const response = await auth.api.signInAnonymous({ asResponse: true });
	const cookie = cookieFrom(response);
	const session = await auth.api.getSession({ headers: headersWith(cookie) });
	if (!session) {
		throw new Error("Anonymous session not created");
	}
	return { cookie, session };
}

async function createPermanentUser(auth: TestAuth, email: string) {
	const { cookie, session } = await signInAnonymous(auth);
	const context = await auth.$context;
	await context.internalAdapter.updateUser(session.user.id, {
		email,
		isAnonymous: false,
	});
	return { cookie, session };
}

async function captureApiError(promise: Promise<unknown>) {
	try {
		await promise;
	} catch (error) {
		return error as {
			status?: string;
			body?: { code?: string; message?: string };
		};
	}
	throw new Error("Expected API call to fail");
}

describe("recovery code helpers", () => {
	test("normalizes case, separators and ambiguous characters", () => {
		expect(normalizeRecoveryCode("abcd-efgh")).toBe("ABCDEFGH");
		expect(normalizeRecoveryCode(" AB1O-0I ")).toBe("AB");
	});

	test("hashes normalized codes deterministically", () => {
		expect(hashRecoveryCode("abcde-fghij")).toBe(
			hashRecoveryCode("ABCDE FGHIJ"),
		);
		expect(hashRecoveryCode("ABCDE-FGHIJ")).not.toBe(
			hashRecoveryCode("ABCDE-FGHIK"),
		);
	});
});

describe("recovery code flows", () => {
	test("generates ten unique formatted codes", async () => {
		const auth = createTestAuth();
		const { cookie } = await createPermanentUser(auth, "gen@example.com");

		const { codes } = await auth.api.generateRecoveryCodes({
			headers: headersWith(cookie),
		});

		expect(codes).toHaveLength(10);
		expect(new Set(codes).size).toBe(10);
		for (const code of codes) {
			expect(code).toMatch(/^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/);
		}

		const { remaining } = await auth.api.getRecoveryCodeStatus({
			headers: headersWith(cookie),
		});
		expect(remaining).toBe(10);
	});

	test("consumes a code once and starts a new session", async () => {
		const auth = createTestAuth();
		const { cookie, session } = await createPermanentUser(
			auth,
			"verify@example.com",
		);
		const { codes } = await auth.api.generateRecoveryCodes({
			headers: headersWith(cookie),
		});

		const response = await auth.api.verifyRecoveryCode({
			asResponse: true,
			body: { code: codes[0] },
		});
		expect(response.status).toBe(200);

		const recoveryCookie = cookieFrom(response);
		const recovered = await auth.api.getSession({
			headers: headersWith(recoveryCookie),
		});
		expect(recovered?.user.id).toBe(session.user.id);

		const { remaining } = await auth.api.getRecoveryCodeStatus({
			headers: headersWith(recoveryCookie),
		});
		expect(remaining).toBe(9);

		const error = await captureApiError(
			auth.api.verifyRecoveryCode({ body: { code: codes[0] } }),
		);
		expect(error.status).toBe("BAD_REQUEST");
	});

	test("regenerating revokes the previous codes", async () => {
		const auth = createTestAuth();
		const { cookie } = await createPermanentUser(auth, "regen@example.com");

		const first = await auth.api.generateRecoveryCodes({
			headers: headersWith(cookie),
		});
		const second = await auth.api.generateRecoveryCodes({
			headers: headersWith(cookie),
		});

		const error = await captureApiError(
			auth.api.verifyRecoveryCode({ body: { code: first.codes[0] } }),
		);
		expect(error.status).toBe("BAD_REQUEST");

		const { remaining } = await auth.api.getRecoveryCodeStatus({
			headers: headersWith(cookie),
		});
		expect(remaining).toBe(second.codes.length);
	});

	test("revoking removes all codes", async () => {
		const auth = createTestAuth();
		const { cookie } = await createPermanentUser(auth, "revoke@example.com");
		const { codes } = await auth.api.generateRecoveryCodes({
			headers: headersWith(cookie),
		});

		const { remaining } = await auth.api.revokeRecoveryCodes({
			headers: headersWith(cookie),
		});
		expect(remaining).toBe(0);

		const error = await captureApiError(
			auth.api.verifyRecoveryCode({ body: { code: codes[0] } }),
		);
		expect(error.status).toBe("BAD_REQUEST");
	});

	test("anonymous accounts cannot generate recovery codes", async () => {
		const auth = createTestAuth();
		const { cookie } = await signInAnonymous(auth);

		const error = await captureApiError(
			auth.api.generateRecoveryCodes({ headers: headersWith(cookie) }),
		);
		expect(error.body?.message).toContain("Converta a conta");
	});
});

describe("anonymous account guards", () => {
	test("anonymous accounts cannot enable TOTP", async () => {
		const auth = createTestAuth();
		const { cookie } = await signInAnonymous(auth);

		const error = await captureApiError(
			auth.api.enableTwoFactor({
				headers: headersWith(cookie),
				body: { method: "totp" },
			}),
		);

		expect(error.body?.code).toBe("ANONYMOUS_TOTP_NOT_ALLOWED");
		expect(error.body?.message).toContain("Converta a conta");
	});

	test("permanent accounts can enable TOTP", async () => {
		const auth = createTestAuth();
		const { cookie } = await createPermanentUser(auth, "totp@example.com");

		const result = await auth.api.enableTwoFactor({
			headers: headersWith(cookie),
			body: { method: "totp" },
		});

		if (result.method !== "totp") {
			throw new Error("Expected TOTP method");
		}
		expect(result.totpURI).toContain("otpauth://totp/");
		expect(result.backupCodes.length).toBeGreaterThan(0);
	});
});

describe("placeholder email detection", () => {
	test("identifies synthetic anonymous emails", () => {
		expect(isPlaceholderEmail("temp-abc@anonymous.gauss.invalid")).toBe(true);
		expect(isPlaceholderEmail("removed-1@anonymous.gauss.invalid")).toBe(true);
		expect(isPlaceholderEmail("user@example.com")).toBe(false);
	});
});
