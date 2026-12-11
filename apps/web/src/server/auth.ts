import "server-only";

import { createAuth } from "@gauss/auth";
import { nextCookies } from "better-auth/next-js";

import { ENV } from "@/env";
import { db } from "./db";

export const auth = createAuth(ENV, db, {
	plugins: [nextCookies()],
});
