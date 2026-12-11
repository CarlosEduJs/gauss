import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@gauss/db";
import * as schema from "@gauss/db/schema/auth";
import { type BetterAuthPlugin, betterAuth } from "better-auth";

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
		}),
		trustedOrigins: [env.CORS_ORIGIN, ...(options.desktopOrigins ?? [])],
		emailAndPassword: { enabled: true },
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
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
			},
		},
		advanced: {
			defaultCookieAttributes: {
				sameSite: isProduction ? "none" : "lax",
				secure: isProduction,
				httpOnly: true,
			},
		},
		plugins: options.plugins ?? [],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
