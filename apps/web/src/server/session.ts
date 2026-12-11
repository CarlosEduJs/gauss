import "server-only";

import type { DbContext } from "@gauss/db";

import { headers } from "next/headers";
import { cache } from "react";

import { auth } from "./auth";
import { UnauthorizedError } from "./errors";

export const getServerSession = cache(async () => {
	return auth.api.getSession({
		headers: await headers(),
	});
});

export async function requireSession() {
	const session = await getServerSession();

	if (!session) {
		throw new UnauthorizedError();
	}

	return session;
}

export function getDbContext(session: {
	user: { id: string; role?: string | null };
}): DbContext {
	return {
		userId: session.user.id,
		role: session.user.role === "admin" ? "admin" : "user",
	};
}

export async function requireDbContext(): Promise<DbContext> {
	return getDbContext(await requireSession());
}
