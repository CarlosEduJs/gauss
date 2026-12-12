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
const STEP_UP_PENDING_MS = 30 * 1000;
const STEP_UP_ATTEMPT_PREFIX = "step-up-attempts:";

type StepUpAttempt = {
	failed: number;
	lockedUntil: string | null;
	pendingUntil: string | null;
	lease: string | null;
};

type Admission =
	| { status: "ok"; lease: string }
	| { status: "locked" }
	| { status: "in_progress" };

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
			pendingUntil:
				typeof parsed.pendingUntil === "string" ? parsed.pendingUntil : null,
			lease: typeof parsed.lease === "string" ? parsed.lease : null,
		};
	} catch {
		return {
			failed: 0,
			lockedUntil: null,
			pendingUntil: null,
			lease: null,
		};
	}
}

function timestamp(value: string | null): number | null {
	if (!value) {
		return null;
	}
	const parsed = new Date(value).getTime();
	return Number.isFinite(parsed) ? parsed : null;
}

function serialize(attempt: StepUpAttempt): string {
	return JSON.stringify(attempt);
}

async function acquireAttempt(userId: string): Promise<Admission> {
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

		const attempt = row
			? parseAttempt(row.value)
			: {
					failed: 0,
					lockedUntil: null,
					pendingUntil: null,
					lease: null,
				};

		const lock = timestamp(attempt.lockedUntil);
		if (lock && lock > now) {
			return { status: "locked" };
		}

		const pending = timestamp(attempt.pendingUntil);
		if (pending && pending > now) {
			return { status: "in_progress" };
		}

		const failed = lock ? 0 : attempt.failed;
		if (failed >= MAX_STEP_UP_ATTEMPTS) {
			return { status: "locked" };
		}

		const lease = randomUUID();
		const next: StepUpAttempt = {
			failed,
			lockedUntil: null,
			pendingUntil: new Date(now + STEP_UP_PENDING_MS).toISOString(),
			lease,
		};
		const expiresAt = new Date(now + STEP_UP_LOCK_MS);

		if (row) {
			await tx
				.update(verification)
				.set({ value: serialize(next), expiresAt })
				.where(eq(verification.id, row.id));
		} else {
			await tx.insert(verification).values({
				id: randomUUID(),
				identifier,
				value: serialize(next),
				expiresAt,
			});
		}

		return { status: "ok", lease };
	});
}

async function recordFailure(userId: string, lease: string): Promise<boolean> {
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

		if (!row) {
			return false;
		}

		const attempt = parseAttempt(row.value);
		if (attempt.lease !== lease) {
			return false;
		}

		const lock = timestamp(attempt.lockedUntil);
		const failed = (lock ? 0 : attempt.failed) + 1;
		const locked = failed >= MAX_STEP_UP_ATTEMPTS;
		const next: StepUpAttempt = {
			failed,
			lockedUntil: locked
				? new Date(now + STEP_UP_LOCK_MS).toISOString()
				: null,
			pendingUntil: null,
			lease: null,
		};
		const expiresAt = new Date(now + STEP_UP_LOCK_MS);

		await tx
			.update(verification)
			.set({ value: serialize(next), expiresAt })
			.where(eq(verification.id, row.id));

		return locked;
	});
}

async function recordSuccess(userId: string, lease: string): Promise<void> {
	await db.transaction(async (tx) => {
		await tx.execute(
			sql`select pg_advisory_xact_lock(hashtext(${userId})::bigint)`,
		);

		const identifier = attemptIdentifier(userId);
		const [row] = await tx
			.select({ id: verification.id, value: verification.value })
			.from(verification)
			.where(eq(verification.identifier, identifier))
			.limit(1);

		if (!row || parseAttempt(row.value).lease !== lease) {
			return;
		}

		await tx.delete(verification).where(eq(verification.id, row.id));
	});
}

export async function requireTotpStepUp(
	code: string | undefined,
	options: { force?: boolean } = {},
) {
	const session = await requireSession();

	if (!session.user.twoFactorEnabled) {
		return session;
	}

	if (!options.force && isRecentStepUp(session.session.stepUpAt)) {
		return session;
	}

	const trimmed = code?.trim() ?? "";
	if (!TOTP_CODE_REGEX.test(trimmed)) {
		throw new ValidationError("Informe o código TOTP de 6 dígitos.");
	}

	const admission = await acquireAttempt(session.user.id);
	if (admission.status === "locked") {
		throw new ForbiddenError(
			"Muitas tentativas de TOTP. Tente novamente em alguns minutos.",
		);
	}
	if (admission.status === "in_progress") {
		throw new ForbiddenError(
			"Já existe uma confirmação TOTP em andamento. Aguarde e tente novamente.",
		);
	}

	try {
		await auth.api.verifyTOTP({
			headers: await headers(),
			body: { code: trimmed },
		});
	} catch {
		if (await recordFailure(session.user.id, admission.lease)) {
			throw new ForbiddenError(
				"Muitas tentativas de TOTP. Tente novamente em alguns minutos.",
			);
		}
		throw new ValidationError("Código TOTP inválido.");
	}

	await recordSuccess(session.user.id, admission.lease);
	return session;
}
