"use server";

import { ANONYMOUS_EMAIL_DOMAIN, isPlaceholderEmail } from "@gauss/auth";
import { passkey, user } from "@gauss/db";
import { and, eq, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";

import { auth } from "../auth";
import { db } from "../db";
import {
	ConflictError,
	NotFoundError,
	toActionError,
	ValidationError,
} from "../errors";
import { requireSession } from "../session";
import { requireTotpStepUp } from "../step-up";
import type { ActionResult } from "../types";

const totpCodeSchema = z.string().trim().optional();

const updateEmailSchema = z.object({
	email: z.email("E-mail inválido.").trim().toLowerCase(),
	totpCode: totpCodeSchema,
});

const removeEmailSchema = z
	.object({
		totpCode: totpCodeSchema,
	})
	.optional();

const deletePasskeySchema = z.object({
	id: z.string().min(1),
	totpCode: totpCodeSchema,
});

const deleteAccountSchema = z
	.object({
		totpCode: totpCodeSchema,
	})
	.optional();

const recoveryCodesSchema = z
	.object({
		totpCode: totpCodeSchema,
	})
	.optional();

function placeholderEmailForUser(userId: string): string {
	return `removed-${userId}@${ANONYMOUS_EMAIL_DOMAIN}`;
}

function isUniqueViolation(error: unknown): boolean {
	if (!error || typeof error !== "object") {
		return false;
	}

	const direct = error as { code?: unknown; cause?: unknown };
	if (direct.code === "23505") {
		return true;
	}

	const cause = direct.cause;
	return (
		!!cause &&
		typeof cause === "object" &&
		(cause as { code?: unknown }).code === "23505"
	);
}

function apiErrorMessage(error: unknown, fallback: string): string {
	if (error && typeof error === "object" && "message" in error) {
		const message = String((error as { message: unknown }).message);
		return message === "" ? fallback : message;
	}
	return fallback;
}

export async function updateEmailAction(
	input: unknown,
): Promise<ActionResult<{ email: string }>> {
	try {
		const parsed = updateEmailSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("E-mail inválido.");
		}

		const session = await requireTotpStepUp(parsed.data.totpCode);
		const email = parsed.data.email;

		if (isPlaceholderEmail(email)) {
			throw new ValidationError("Domínio de e-mail reservado.");
		}

		if (email === session.user.email && !session.user.emailIsPlaceholder) {
			return { ok: true, data: { email } };
		}

		const existing = await db
			.select({ id: user.id })
			.from(user)
			.where(and(eq(user.email, email), ne(user.id, session.user.id)))
			.limit(1);

		if (existing.length > 0) {
			throw new ConflictError("Este e-mail já está em uso.");
		}

		try {
			await db
				.update(user)
				.set({ email, emailVerified: false, emailIsPlaceholder: false })
				.where(eq(user.id, session.user.id));
		} catch (error) {
			if (isUniqueViolation(error)) {
				throw new ConflictError("Este e-mail já está em uso.");
			}
			throw error;
		}

		return { ok: true, data: { email } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function removeEmailAction(
	input?: unknown,
): Promise<ActionResult<{ email: string }>> {
	try {
		const parsed = removeEmailSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		const session = await requireTotpStepUp(parsed.data?.totpCode);
		const email = placeholderEmailForUser(session.user.id);

		await db
			.update(user)
			.set({ email, emailVerified: false, emailIsPlaceholder: true })
			.where(eq(user.id, session.user.id));

		return { ok: true, data: { email } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function convertAnonymousToPermanentAction(): Promise<
	ActionResult<{ isAnonymous: boolean }>
> {
	try {
		const session = await requireSession();

		if (!session.user.isAnonymous) {
			return { ok: true, data: { isAnonymous: false } };
		}

		const passkeys = await db
			.select({ id: passkey.id })
			.from(passkey)
			.where(eq(passkey.userId, session.user.id))
			.limit(1);

		if (passkeys.length === 0) {
			throw new ValidationError(
				"Adicione uma passkey antes de converter a conta.",
			);
		}

		const [updated] = await db
			.update(user)
			.set({ isAnonymous: false })
			.where(eq(user.id, session.user.id))
			.returning({ id: user.id });

		if (!updated) {
			throw new NotFoundError("Conta não encontrada.");
		}

		return { ok: true, data: { isAnonymous: false } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function disableTotpAction(
	input?: unknown,
): Promise<ActionResult<{ disabled: true }>> {
	try {
		const parsed = recoveryCodesSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		await requireTotpStepUp(parsed.data?.totpCode);

		try {
			await auth.api.disableTwoFactor({
				headers: await headers(),
				body: {},
			});
		} catch (error) {
			throw new ValidationError(
				apiErrorMessage(error, "Falha ao desativar o TOTP."),
			);
		}

		return { ok: true, data: { disabled: true } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function generateBackupCodesAction(
	input?: unknown,
): Promise<ActionResult<{ backupCodes: string[] }>> {
	try {
		const parsed = recoveryCodesSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		await requireTotpStepUp(parsed.data?.totpCode);

		try {
			const result = await auth.api.generateBackupCodes({
				headers: await headers(),
				body: {},
			});
			return { ok: true, data: { backupCodes: result.backupCodes } };
		} catch (error) {
			throw new ValidationError(
				apiErrorMessage(error, "Falha ao gerar códigos de recuperação."),
			);
		}
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function verifyStepUpAction(
	input?: unknown,
): Promise<ActionResult<{ verified: true }>> {
	try {
		const parsed = recoveryCodesSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		await requireTotpStepUp(parsed.data?.totpCode, { force: true });
		return { ok: true, data: { verified: true } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function deletePasskeyAction(
	input: unknown,
): Promise<ActionResult<{ id: string }>> {
	try {
		const parsed = deletePasskeySchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Passkey inválida.");
		}

		await requireTotpStepUp(parsed.data.totpCode);

		try {
			await auth.api.deletePasskey({
				headers: await headers(),
				body: { id: parsed.data.id },
			});
		} catch (error) {
			throw new ValidationError(
				apiErrorMessage(error, "Falha ao remover passkey."),
			);
		}

		return { ok: true, data: { id: parsed.data.id } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function generateRecoveryCodesAction(
	input?: unknown,
): Promise<ActionResult<{ codes: string[] }>> {
	try {
		const parsed = recoveryCodesSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		await requireTotpStepUp(parsed.data?.totpCode);

		const { codes } = await auth.api.generateRecoveryCodes({
			headers: await headers(),
		});

		return { ok: true, data: { codes } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function getRecoveryCodeStatusAction(): Promise<
	ActionResult<{ remaining: number }>
> {
	try {
		const { remaining } = await auth.api.getRecoveryCodeStatus({
			headers: await headers(),
		});

		return { ok: true, data: { remaining } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function revokeRecoveryCodesAction(
	input?: unknown,
): Promise<ActionResult<{ remaining: number }>> {
	try {
		const parsed = recoveryCodesSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		await requireTotpStepUp(parsed.data?.totpCode);

		const { remaining } = await auth.api.revokeRecoveryCodes({
			headers: await headers(),
		});

		return { ok: true, data: { remaining } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function deleteAccountAction(
	input?: unknown,
): Promise<ActionResult<{ deleted: true }>> {
	try {
		const parsed = deleteAccountSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("Código TOTP inválido.");
		}

		await requireTotpStepUp(parsed.data?.totpCode);

		try {
			await auth.api.deleteUser({
				headers: await headers(),
				body: {},
			});
		} catch (error) {
			throw new ValidationError(
				apiErrorMessage(error, "Falha ao excluir a conta."),
			);
		}

		return { ok: true, data: { deleted: true } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}
