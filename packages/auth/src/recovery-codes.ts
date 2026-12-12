import { createHash, randomInt } from "node:crypto";

import type { BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint, sessionMiddleware } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import * as z from "zod";

const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH = 10;
const CODE_GROUP = 5;
const DEFAULT_CODE_COUNT = 10;
const MAX_CODE_COUNT = 20;

const codeSchema = z.object({
	code: z.string().trim().min(1, "Informe um código de recuperação."),
});

export type RecoveryCodesOptions = {
	count?: number;
};

export function normalizeRecoveryCode(code: string): string {
	return code.toUpperCase().replace(/[^2-9A-HJ-NP-Z]/g, "");
}

export function hashRecoveryCode(code: string): string {
	return createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}

function generateRecoveryCode(): string {
	let raw = "";
	for (let index = 0; index < CODE_LENGTH; index += 1) {
		raw += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
	}
	return `${raw.slice(0, CODE_GROUP)}-${raw.slice(CODE_GROUP)}`;
}

export function recoveryCodes(options: RecoveryCodesOptions = {}) {
	const count = Math.min(
		Math.max(options.count ?? DEFAULT_CODE_COUNT, 1),
		MAX_CODE_COUNT,
	);

	return {
		id: "recovery-codes",
		schema: {
			recoveryCode: {
				fields: {
					codeHash: {
						type: "string",
						required: true,
						unique: true,
						returned: false,
					},
					userId: {
						type: "string",
						required: true,
						returned: false,
						references: {
							model: "user",
							field: "id",
						},
						index: true,
					},
				},
			},
		},
		endpoints: {
			generateRecoveryCodes: createAuthEndpoint(
				"/recovery-codes/generate",
				{
					method: "POST",
					use: [sessionMiddleware],
				},
				async (ctx) => {
					const session = ctx.context.session;

					if (session.user.isAnonymous) {
						throw ctx.error("BAD_REQUEST", {
							message:
								"Converta a conta em permanente antes de gerar códigos de recuperação.",
						});
					}

					const codes: string[] = [];
					for (let index = 0; index < count; index += 1) {
						codes.push(generateRecoveryCode());
					}

					await ctx.context.adapter.transaction(async (trx) => {
						await trx.deleteMany({
							model: "recoveryCode",
							where: [{ field: "userId", value: session.user.id }],
						});

						for (const code of codes) {
							await trx.create({
								model: "recoveryCode",
								data: {
									codeHash: hashRecoveryCode(code),
									userId: session.user.id,
								},
							});
						}
					});

					return ctx.json({ codes });
				},
			),
			getRecoveryCodeStatus: createAuthEndpoint(
				"/recovery-codes/status",
				{
					method: "GET",
					use: [sessionMiddleware],
				},
				async (ctx) => {
					const remaining = await ctx.context.adapter.count({
						model: "recoveryCode",
						where: [{ field: "userId", value: ctx.context.session.user.id }],
					});

					return ctx.json({ remaining });
				},
			),
			revokeRecoveryCodes: createAuthEndpoint(
				"/recovery-codes/revoke",
				{
					method: "POST",
					use: [sessionMiddleware],
				},
				async (ctx) => {
					await ctx.context.adapter.deleteMany({
						model: "recoveryCode",
						where: [{ field: "userId", value: ctx.context.session.user.id }],
					});

					return ctx.json({ remaining: 0 });
				},
			),
			verifyRecoveryCode: createAuthEndpoint(
				"/recovery-codes/verify",
				{
					method: "POST",
					body: codeSchema,
				},
				async (ctx) => {
					const normalized = normalizeRecoveryCode(ctx.body.code);
					if (normalized.length !== CODE_LENGTH) {
						throw ctx.error("BAD_REQUEST", {
							message: "Código de recuperação inválido.",
						});
					}

					const record = await ctx.context.adapter.consumeOne<{
						id: string;
						userId: string;
					}>({
						model: "recoveryCode",
						where: [
							{
								field: "codeHash",
								value: hashRecoveryCode(normalized),
							},
						],
					});

					if (!record) {
						throw ctx.error("BAD_REQUEST", {
							message: "Código de recuperação inválido ou já utilizado.",
						});
					}

					const user = await ctx.context.internalAdapter.findUserById(
						record.userId,
					);
					if (!user) {
						throw ctx.error("BAD_REQUEST", {
							message: "Conta não encontrada.",
						});
					}

					const session = await ctx.context.internalAdapter.createSession(
						user.id,
					);
					await setSessionCookie(ctx, { session, user });

					return ctx.json({ session, user });
				},
			),
		},
	} satisfies BetterAuthPlugin;
}
