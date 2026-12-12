import { describe, expect, test } from "bun:test";
import { randomBytes } from "node:crypto";
import { passkey } from "@better-auth/passkey";
import { isPlaceholderEmail } from "@gauss/auth";
import { anonymousAccountGuards } from "@gauss/auth/anonymous-guards";
import {
	hashRecoveryCode,
	normalizeRecoveryCode,
	recoveryCodes,
} from "@gauss/auth/recovery-codes";
import { stepUpGuards } from "@gauss/auth/step-up-guards";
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
		session: {
			additionalFields: {
				stepUpAt: {
					type: "date",
					required: false,
					input: false,
				},
			},
		},
		plugins: [
			anonymous(),
			anonymousAccountGuards(),
			twoFactor({ issuer: "Gauss", allowPasswordless: true }),
			passkey(),
			stepUpGuards(),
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

async function authRequest(
	auth: TestAuth,
	path: string,
	options: {
		cookie?: string;
		method?: string;
		body?: unknown;
	} = {},
) {
	const baseURL = "http://localhost:3001";
	return auth.handler(
		new Request(`${baseURL}/api/auth${path}`, {
			method: options.method ?? "POST",
			headers: {
				...(options.cookie ? { cookie: options.cookie } : {}),
				"content-type": "application/json",
				origin: baseURL,
			},
			body:
				options.body === undefined ? undefined : JSON.stringify(options.body),
		}),
	);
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

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function decodeBase32(input: string): string {
	let bits = 0;
	let value = 0;
	const bytes: number[] = [];
	for (const char of input.replace(/=+$/, "").toUpperCase()) {
		const index = BASE32_ALPHABET.indexOf(char);
		if (index === -1) {
			throw new Error(`Invalid base32 character: ${char}`);
		}
		value = (value << 5) | index;
		bits += 5;
		if (bits >= 8) {
			bits -= 8;
			bytes.push((value >>> bits) & 0xff);
		}
	}
	return new TextDecoder().decode(new Uint8Array(bytes));
}

async function enableTotpAndVerify(auth: TestAuth, cookie: string) {
	const setup = await auth.api.enableTwoFactor({
		headers: headersWith(cookie),
		body: { method: "totp" },
	});
	if (setup.method !== "totp") {
		throw new Error("Expected TOTP setup");
	}
	const encodedSecret = new URL(setup.totpURI).searchParams.get("secret");
	if (!encodedSecret) {
		throw new Error("TOTP secret not found");
	}
	const secret = decodeBase32(encodedSecret);
	const nextCookie = await verifyTotp(auth, cookie, secret);
	return { secret, cookie: nextCookie };
}

async function verifyTotp(
	auth: TestAuth,
	cookie: string,
	secret: string,
): Promise<string> {
	const { code } = await auth.api.generateTOTP({ body: { secret } });
	const response = await auth.api.verifyTOTP({
		headers: headersWith(cookie),
		body: { code },
		asResponse: true,
	});
	if (!response.ok) {
		throw new Error(`TOTP verification failed: ${response.status}`);
	}
	return cookieFrom(response) || cookie;
}

async function clearStepUp(auth: TestAuth, cookie: string) {
	const session = await auth.api.getSession({ headers: headersWith(cookie) });
	if (!session) {
		throw new Error("Session not found");
	}
	const context = await auth.$context;
	await context.internalAdapter.updateSession(session.session.token, {
		stepUpAt: null,
	});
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

describe("endpoint step-up guards", () => {
	test("get-totp-uri is blocked after enrollment", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(auth, "uri@example.com");
		const { cookie } = await enableTotpAndVerify(auth, created.cookie);

		const error = await captureApiError(
			auth.api.getTOTPURI({ headers: headersWith(cookie), body: {} }),
		);
		expect(error.body?.code).toBe("TOTP_URI_LOCKED");
	});

	test("enabling TOTP is blocked when it is already active", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(auth, "enable-again@example.com");
		const { cookie } = await enableTotpAndVerify(auth, created.cookie);

		const error = await captureApiError(
			auth.api.enableTwoFactor({
				headers: headersWith(cookie),
				body: { method: "totp" },
			}),
		);
		expect(error.body?.code).toBe("TOTP_URI_LOCKED");
	});

	test("direct HTTP recovery endpoints require step-up", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(
			auth,
			"http-recovery@example.com",
		);
		const { cookie } = await enableTotpAndVerify(auth, created.cookie);
		await clearStepUp(auth, cookie);

		for (const path of ["/recovery-codes/generate", "/recovery-codes/revoke"]) {
			const response = await authRequest(auth, path, { cookie });
			expect(response.status).toBe(403);
			const body = (await response.json()) as { code?: string };
			expect(body.code).toBe("STEP_UP_REQUIRED");
		}
	});

	test("direct HTTP TOTP setup routes never expose an active secret", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(auth, "http-totp@example.com");
		const { cookie } = await enableTotpAndVerify(auth, created.cookie);

		const requests = [
			{ path: "/two-factor/get-totp-uri", body: {} },
			{ path: "/two-factor/enable", body: { method: "totp" } },
		];

		for (const request of requests) {
			const response = await authRequest(auth, request.path, {
				cookie,
				body: request.body,
			});
			expect(response.status).toBe(403);
			const body = (await response.json()) as { code?: string };
			expect(body.code).toBe("TOTP_URI_LOCKED");
			expect(JSON.stringify(body)).not.toContain("otpauth://");
		}
	});

	test("sensitive endpoints reject requests without recent step-up", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(auth, "guard@example.com");
		const { cookie } = await enableTotpAndVerify(auth, created.cookie);
		await clearStepUp(auth, cookie);

		const attempts = [
			() =>
				auth.api.changeEmail({
					headers: headersWith(cookie),
					body: { newEmail: "new@example.com" },
				}),
			() => auth.api.deleteUser({ headers: headersWith(cookie), body: {} }),
			() =>
				auth.api.deletePasskey({
					headers: headersWith(cookie),
					body: { id: "missing" },
				}),
			() => auth.api.generateRecoveryCodes({ headers: headersWith(cookie) }),
			() => auth.api.revokeRecoveryCodes({ headers: headersWith(cookie) }),
			() =>
				auth.api.disableTwoFactor({
					headers: headersWith(cookie),
					body: {},
				}),
		];

		for (const attempt of attempts) {
			const error = await captureApiError(attempt());
			expect(error.body?.code).toBe("STEP_UP_REQUIRED");
		}
	});

	test("wrong TOTP code does not grant step-up for disabling", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(auth, "wrong-stepup@example.com");
		const { secret, cookie } = await enableTotpAndVerify(auth, created.cookie);
		await clearStepUp(auth, cookie);

		const { code } = await auth.api.generateTOTP({ body: { secret } });
		const wrongCode = `${code[0] === "0" ? "1" : "0"}${code.slice(1)}`;

		const invalid = await captureApiError(
			auth.api.verifyTOTP({
				headers: headersWith(cookie),
				body: { code: wrongCode },
			}),
		);
		expect(invalid.body?.code).toBe("INVALID_CODE");

		const denied = await captureApiError(
			auth.api.disableTwoFactor({
				headers: headersWith(cookie),
				body: {},
			}),
		);
		expect(denied.body?.code).toBe("STEP_UP_REQUIRED");
	});

	test("verifying TOTP admits disabling TOTP", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(auth, "disable@example.com");
		const { secret, cookie } = await enableTotpAndVerify(auth, created.cookie);
		await clearStepUp(auth, cookie);

		const denied = await captureApiError(
			auth.api.disableTwoFactor({
				headers: headersWith(cookie),
				body: {},
			}),
		);
		expect(denied.body?.code).toBe("STEP_UP_REQUIRED");

		const refreshedCookie = await verifyTotp(auth, cookie, secret);
		const result = await auth.api.disableTwoFactor({
			headers: headersWith(refreshedCookie),
			body: {},
		});
		expect(result.status).toBe(true);
	});

	test("recovery generation requires step-up when TOTP is active", async () => {
		const auth = createTestAuth();
		const created = await createPermanentUser(
			auth,
			"recovery-stepup@example.com",
		);
		const { secret, cookie } = await enableTotpAndVerify(auth, created.cookie);
		await clearStepUp(auth, cookie);

		const denied = await captureApiError(
			auth.api.generateRecoveryCodes({ headers: headersWith(cookie) }),
		);
		expect(denied.body?.code).toBe("STEP_UP_REQUIRED");

		const refreshedCookie = await verifyTotp(auth, cookie, secret);
		const { codes } = await auth.api.generateRecoveryCodes({
			headers: headersWith(refreshedCookie),
		});
		expect(codes).toHaveLength(10);
	});
});

describe("placeholder email detection", () => {
	test("identifies synthetic anonymous emails", () => {
		expect(isPlaceholderEmail("temp-abc@anonymous.gauss.invalid")).toBe(true);
		expect(isPlaceholderEmail("removed-1@anonymous.gauss.invalid")).toBe(true);
		expect(isPlaceholderEmail("user@example.com")).toBe(false);
	});
});
