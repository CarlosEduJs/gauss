import type { BetterAuthPlugin } from "better-auth";
import {
	APIError,
	createAuthMiddleware,
	getSessionFromCtx,
} from "better-auth/api";

export const ANONYMOUS_TOTP_ERROR_MESSAGE =
	"Converta a conta em permanente antes de ativar o TOTP.";

export function anonymousAccountGuards() {
	return {
		id: "anonymous-account-guards",
		hooks: {
			before: [
				{
					matcher: (ctx) => ctx.path === "/two-factor/enable",
					handler: createAuthMiddleware(async (ctx) => {
						const session = await getSessionFromCtx(ctx, {
							disableRefresh: true,
						});

						if (session?.user.isAnonymous) {
							throw APIError.from("BAD_REQUEST", {
								message: ANONYMOUS_TOTP_ERROR_MESSAGE,
								code: "ANONYMOUS_TOTP_NOT_ALLOWED",
							});
						}
					}),
				},
			],
		},
	} satisfies BetterAuthPlugin;
}
