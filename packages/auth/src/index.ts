import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { passkey } from "@better-auth/passkey";
import type { Database } from "@gauss/db";
import * as schema from "@gauss/db/schema/auth";
import { type BetterAuthPlugin, betterAuth } from "better-auth";
import { anonymous, twoFactor } from "better-auth/plugins";

import { anonymousAccountGuards } from "./anonymous-guards";
import { recoveryCodes } from "./recovery-codes";
import { stepUpGuards } from "./step-up-guards";

export const ANONYMOUS_EMAIL_DOMAIN = "anonymous.gauss.invalid";

export function isPlaceholderEmail(email: string): boolean {
	return email.toLowerCase().endsWith(`@${ANONYMOUS_EMAIL_DOMAIN}`);
}

export type AuthConfig = {
	BETTER_AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	CORS_ORIGIN: string;
	NODE_ENV?: string;
};

export type CreateAuthOptions = {
	desktopOrigins?: readonly string[];
	plugins?: BetterAuthPlugin[];
};

export function createAuth(
	env: AuthConfig,
	database: Database,
	options: CreateAuthOptions = {},
) {
	const isProduction = env.NODE_ENV === "production";

	return betterAuth({
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
			transaction: true,
		}),
		trustedOrigins: [env.CORS_ORIGIN, ...(options.desktopOrigins ?? [])],
		emailAndPassword: { enabled: false },
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		session: {
			expiresIn: 60 * 60 * 24 * 7,
			updateAge: 60 * 60 * 24,
			freshAge: 60 * 60,
			cookieCache: { enabled: false },
			additionalFields: {
				stepUpAt: {
					type: "date",
					required: false,
					input: false,
				},
			},
		},
		user: {
			additionalFields: {
				role: {
					type: "string",
					required: false,
					defaultValue: "user",
					input: false,
				},
				handle: {
					type: "string",
					required: false,
					input: false,
				},
				emailIsPlaceholder: {
					type: "boolean",
					required: false,
					defaultValue: false,
					input: false,
				},
			},
			changeEmail: {
				enabled: true,
				updateEmailWithoutVerification: true,
			},
			deleteUser: { enabled: true },
		},
		databaseHooks: {
			user: {
				create: {
					before: async (newUser) => ({
						data: {
							...newUser,
							emailIsPlaceholder: isPlaceholderEmail(newUser.email),
						},
					}),
				},
				update: {
					before: async (updatedUser) => {
						if (typeof updatedUser.email !== "string") {
							return;
						}

						return {
							data: {
								...updatedUser,
								emailIsPlaceholder: isPlaceholderEmail(updatedUser.email),
							},
						};
					},
				},
			},
		},
		advanced: {
			defaultCookieAttributes: {
				sameSite: isProduction ? "none" : "lax",
				secure: isProduction,
				httpOnly: true,
			},
		},
		plugins: [
			anonymous({ emailDomainName: ANONYMOUS_EMAIL_DOMAIN }),
			anonymousAccountGuards(),
			passkey({ rpName: "Gauss" }),
			twoFactor({ issuer: "Gauss", allowPasswordless: true }),
			stepUpGuards(),
			recoveryCodes(),
			...(options.plugins ?? []),
		],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
