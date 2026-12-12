import type { BetterAuthPlugin } from "better-auth";
import {
	APIError,
	createAuthMiddleware,
	getSessionFromCtx,
} from "better-auth/api";

const STEP_UP_TTL_MS = 5 * 60 * 1000;

const STEP_UP_PATHS = new Set([
	"/change-email",
	"/delete-user",
	"/passkey/delete-passkey",
	"/recovery-codes/generate",
	"/recovery-codes/revoke",
	"/two-factor/disable",
]);

type GuardSession = {
	session: {
		token: string;
		stepUpAt?: Date | string | null;
	};
	user: {
		id: string;
		twoFactorEnabled?: boolean | null;
	};
};

export const STEP_UP_REQUIRED_MESSAGE =
	"Confirme com um código TOTP antes de continuar.";

function isRecentStepUp(value: Date | string | null | undefined): boolean {
	if (!value) {
		return false;
	}
	const timestamp = new Date(value).getTime();
	return Number.isFinite(timestamp) && Date.now() - timestamp <= STEP_UP_TTL_MS;
}

export function stepUpGuards() {
	return {
		id: "step-up-guards",
		hooks: {
			before: [
				{
					matcher: (ctx) => ctx.path === "/two-factor/get-totp-uri",
					handler: createAuthMiddleware(async (ctx) => {
						const session = (await getSessionFromCtx(ctx, {
							disableRefresh: true,
						})) as GuardSession | null;

						if (session?.user.twoFactorEnabled) {
							throw APIError.from("FORBIDDEN", {
								message:
									"O TOTP já está ativo. Reconfigure-o apenas após remover o fator atual.",
								code: "TOTP_URI_LOCKED",
							});
						}
					}),
				},
				{
					matcher: (ctx) => STEP_UP_PATHS.has(ctx.path ?? ""),
					handler: createAuthMiddleware(async (ctx) => {
						const session = (await getSessionFromCtx(ctx, {
							disableRefresh: true,
						})) as GuardSession | null;

						if (!session?.user.twoFactorEnabled) {
							return;
						}

						if (!isRecentStepUp(session.session.stepUpAt)) {
							throw APIError.from("FORBIDDEN", {
								message: STEP_UP_REQUIRED_MESSAGE,
								code: "STEP_UP_REQUIRED",
							});
						}
					}),
				},
			],
			after: [
				{
					matcher: (ctx) => ctx.path === "/two-factor/verify-totp",
					handler: createAuthMiddleware(async (ctx) => {
						const session = (await getSessionFromCtx(ctx, {
							disableRefresh: true,
						})) as GuardSession | null;

						if (!session) {
							return;
						}

						const sessions = await ctx.context.internalAdapter.listSessions(
							session.user.id,
							{ onlyActiveSessions: true },
						);
						const target =
							sessions.find(
								(candidate) => candidate.token === session.session.token,
							) ??
							sessions
								.sort((a, b) => {
									const aTime = new Date(a.createdAt).getTime();
									const bTime = new Date(b.createdAt).getTime();
									return aTime - bTime;
								})
								.at(-1);

						if (target) {
							await ctx.context.internalAdapter.updateSession(target.token, {
								stepUpAt: new Date(),
							});
						}
					}),
				},
			],
		},
	} satisfies BetterAuthPlugin;
}
