"use server";

import { ANONYMOUS_EMAIL_DOMAIN, isPlaceholderEmail } from "@gauss/auth";
import { passkey, user } from "@gauss/db";
import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";

import { db } from "../db";
import {
	ConflictError,
	NotFoundError,
	toActionError,
	ValidationError,
} from "../errors";
import { requireSession } from "../session";
import type { ActionResult } from "../types";

const emailSchema = z.object({
	email: z.email("E-mail inválido.").trim().toLowerCase(),
});

function placeholderEmailForUser(userId: string): string {
	return `removed-${userId}@${ANONYMOUS_EMAIL_DOMAIN}`;
}

export async function updateEmailAction(
	input: unknown,
): Promise<ActionResult<{ email: string }>> {
	try {
		const parsed = emailSchema.safeParse(input);
		if (!parsed.success) {
			throw new ValidationError("E-mail inválido.");
		}

		const session = await requireSession();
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

		await db
			.update(user)
			.set({ email, emailVerified: false, emailIsPlaceholder: false })
			.where(eq(user.id, session.user.id));

		return { ok: true, data: { email } };
	} catch (error) {
		return { ok: false, error: toActionError(error) };
	}
}

export async function removeEmailAction(): Promise<
	ActionResult<{ email: string }>
> {
	try {
		const session = await requireSession();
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

		const hasPasskey = passkeys.length > 0;
		const hasRealEmail = !session.user.emailIsPlaceholder;

		if (!hasPasskey && !hasRealEmail) {
			throw new ValidationError(
				"Adicione uma passkey ou um e-mail antes de converter a conta.",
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
