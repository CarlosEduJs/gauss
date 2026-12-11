import "server-only";

import type { AppErrorCode } from "./errors";

export type ActionError = {
	code: AppErrorCode;
	message: string;
};

export type ActionResult<T> =
	| { ok: true; data: T }
	| { ok: false; error: ActionError };
