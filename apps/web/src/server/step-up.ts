import "server-only";

import { randomUUID } from "node:crypto";
import { isRecentStepUp } from "@gauss/auth/step-up-guards";
import { verification } from "@gauss/db";
import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";

import { auth } from "./auth";
import { db } from "./db";
import { ForbiddenError, ValidationError } from "./errors";
import { requireSession } from "./session";

const TOTP_CODE_REGEX = /^\d{6}$/;
const MAX_STEP_UP_ATTEMPTS = 5;
const STEP_UP_LOCK_MS = 15 * 60 * 1000;
const STEP_UP_ATTEMPT_PREFIX = "step-up-attempts:";

type StepUpAttempt = {
	failed: number;
	lockedUntil: string | null;
};

function attemptIdentifier(userId: string): string {
	return `${STEP_UP_ATTEMPT_PREFIX}${userId}`;
}

function parseAttempt(value: string): StepUpAttempt {
	try {
		const parsed = JSON.parse(value) as Partial<StepUpAttempt>;
		return {
			failed: typeof parsed.failed === "number" ? parsed.failed : 0,
			lockedUntil:
				typeof parsed.lockedUntil === "string" ? parsed.lockedUntil : null,
		};
	} catch {
		return { failed: 0, lockedUntil: null };
	}
}

async function lockedUntil(userId: string): Promise<Date | null> {
	const [row] = await db
		.select({ value: verification.value })
		.from(verification)
		.where(eq(verification.identifier, attemptIdentifier(userId)))
		.limit(1);

	if (!row) {
		return null;
	}

	const { lockedUntil: value } = parseAttempt(row.value);
	if (!value) {
		return null;
	}

	const date = new Date(value);
	return date.getTime() > Date.now() ? date : null;
}

async function recordFailure(userId: string): Promise<boolean> {
	return db.transaction(async (tx) => {
		await tx.execute(
			sql`select pg_advisory_xact_lock(hashtext(${userId})::bigint)`,
		);

		const identifier = attemptIdentifier(userId);
		const now = Date.now();
		const [row] = await tx
			.select({ id: verification.id, value: verification.value })
			.from(verification)
			.where(eq(verification.identifier, identifier))
			.limit(1);

		let failed = 0;
		if (row) {
			const attempt = parseAttempt(row.value);
			const previousLock = attempt.lockedUntil
				? new Date(attempt.lockedUntil).getTime()
				: null;
			if (previousLock && previousLock > now) {
				return true;
			}
			failed = previousLock ? 0 : attempt.failed;
		}

		failed += 1;
		const locked = failed >= MAX_STEP_UP_ATTEMPTS;
		const nextLockedUntil = locked ? now + STEP_UP_LOCK_MS : null;
		const value = JSON.stringify({
			failed,
			lockedUntil: nextLockedUntil
				? new Date(nextLockedUntil).toISOString()
				: null,
		});
		const expiresAt = new Date(nextLockedUntil ?? now + STEP_UP_LOCK_MS);

		if (row) {
			await tx
				.update(verification)
				.set({ value, expiresAt })
				.where(eq(verification.id, row.id));
		} else {
			await tx.insert(verification).values({
				id: randomUUID(),
				identifier,
				value,
				expiresAt,
			});
		}

		return locked;
	});
}

async function clearFailures(userId: string): Promise<void> {
	await db
		.delete(verification)
		.where(eq(verification.identifier, attemptIdentifier(userId)));
}

export async function requireTotpStepUp(code: string | undefined) {
	const session = await requireSession();

	if (!session.user.twoFactorEnabled) {
		return session;
	}

	if (isRecentStepUp(session.session.stepUpAt)) {
		return session;
	}

	const trimmed = code?.trim() ?? "";
	if (!TOTP_CODE_REGEX.test(trimmed)) {
		throw new ValidationError("Informe o código TOTP de 6 dígitos.");
	}

	const locked = await lockedUntil(session.user.id);
	if (locked) {
		throw new ForbiddenError(
			"Muitas tentativas de TOTP. Tente novamente em alguns minutos.",
		);
	}

	try {
		await auth.api.verifyTOTP({
			headers: await headers(),
			body: { code: trimmed },
		});
	} catch {
		if (await recordFailure(session.user.id)) {
			throw new ForbiddenError(
				"Muitas tentativas de TOTP. Tente novamente em alguns minutos.",
			);
		}
		throw new ValidationError("Código TOTP inválido.");
	}

	await clearFailures(session.user.id);
	return session;
}
