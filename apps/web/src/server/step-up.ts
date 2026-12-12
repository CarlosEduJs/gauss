import "server-only";

import { twoFactor } from "@gauss/db";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";

import { auth } from "./auth";
import { db } from "./db";
import { ForbiddenError, ValidationError } from "./errors";
import { requireSession } from "./session";

const TOTP_CODE_REGEX = /^\d{6}$/;
const MAX_STEP_UP_ATTEMPTS = 5;
const STEP_UP_LOCK_MS = 15 * 60 * 1000;

export async function requireTotpStepUp(code: string | undefined) {
	const session = await requireSession();

	if (!session.user.twoFactorEnabled) {
		return session;
	}

	const trimmed = code?.trim() ?? "";
	if (!TOTP_CODE_REGEX.test(trimmed)) {
		throw new ValidationError("Informe o código TOTP de 6 dígitos.");
	}

	const [record] = await db
		.select({
			id: twoFactor.id,
			failedVerificationCount: twoFactor.failedVerificationCount,
			lockedUntil: twoFactor.lockedUntil,
		})
		.from(twoFactor)
		.where(eq(twoFactor.userId, session.user.id))
		.limit(1);

	if (!record) {
		throw new ForbiddenError("TOTP não está configurado para esta conta.");
	}

	if (record.lockedUntil && record.lockedUntil.getTime() > Date.now()) {
		throw new ForbiddenError(
			"Muitas tentativas de TOTP. Tente novamente em alguns minutos.",
		);
	}

	let attempts = record.failedVerificationCount;
	if (record.lockedUntil) {
		attempts = 0;
		await db
			.update(twoFactor)
			.set({ failedVerificationCount: 0, lockedUntil: null })
			.where(eq(twoFactor.id, record.id));
	}

	try {
		await auth.api.verifyTOTP({
			headers: await headers(),
			body: { code: trimmed },
		});
	} catch {
		const next = attempts + 1;
		await db
			.update(twoFactor)
			.set({
				failedVerificationCount: next,
				lockedUntil:
					next >= MAX_STEP_UP_ATTEMPTS
						? new Date(Date.now() + STEP_UP_LOCK_MS)
						: null,
			})
			.where(eq(twoFactor.id, record.id));

		if (next >= MAX_STEP_UP_ATTEMPTS) {
			throw new ForbiddenError(
				"Muitas tentativas de TOTP. Tente novamente em alguns minutos.",
			);
		}

		throw new ValidationError("Código TOTP inválido.");
	}

	if (attempts > 0) {
		await db
			.update(twoFactor)
			.set({ failedVerificationCount: 0, lockedUntil: null })
			.where(eq(twoFactor.id, record.id));
	}

	return session;
}
