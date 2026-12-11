import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import type { DatabaseConfig } from "./config";
import { relations } from "./relations";

export * from "./queries";
export * from "./schema";

export type DbRole = "anon" | "user" | "admin";

export interface DbContext {
	userId?: string | null;
	role?: DbRole;
}

export interface CreateDbOptions {
	pool?: Pool;
}

export function createPool(env: DatabaseConfig): Pool {
	return new Pool({
		connectionString: env.DATABASE_URL,
		max: env.DATABASE_POOL_MAX ?? 10,
		idleTimeoutMillis: 30_000,
		connectionTimeoutMillis: 10_000,
		allowExitOnIdle: true,
	});
}

export function createDb(env: DatabaseConfig, options: CreateDbOptions = {}) {
	const pool = options.pool ?? createPool(env);
	return drizzle({ client: pool, relations });
}

export type Database = ReturnType<typeof createDb>;

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export interface DbClient {
	db: Database;
	pool: Pool;
	close: () => Promise<void>;
}

export function createDbClient(
	env: DatabaseConfig,
	options: CreateDbOptions = {},
): DbClient {
	const pool = options.pool ?? createPool(env);
	const db = drizzle({ client: pool, relations });

	return {
		db,
		pool,
		close: async () => {
			await pool.end();
		},
	};
}

export async function withDbContext<T>(
	db: Database,
	context: DbContext,
	run: (tx: Transaction) => Promise<T>,
): Promise<T> {
	return db.transaction(async (tx) => {
		await tx.execute(
			sql`select set_config('app.user_id', ${context.userId ?? ""}, true), set_config('app.role', ${context.role ?? "anon"}, true)`,
		);
		return run(tx);
	});
}
