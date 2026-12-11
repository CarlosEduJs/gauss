import "server-only";

import { createDb, type Database } from "@gauss/db";

import { ENV } from "@/env";

const globalForDb = globalThis as unknown as {
	gaussDb?: Database;
};

export const db =
	globalForDb.gaussDb ??
	createDb({
		DATABASE_URL: ENV.DATABASE_URL,
		DATABASE_POOL_MAX: ENV.DATABASE_POOL_MAX,
	});

if (ENV.NODE_ENV !== "production") {
	globalForDb.gaussDb = db;
}
