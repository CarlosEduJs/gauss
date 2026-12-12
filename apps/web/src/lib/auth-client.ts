import { passkeyClient } from "@better-auth/passkey/client";
import {
	anonymousClient,
	inferAdditionalFields,
	twoFactorClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import type { auth } from "@/server/auth";

export const authClient = createAuthClient({
	plugins: [
		anonymousClient(),
		passkeyClient(),
		twoFactorClient(),
		inferAdditionalFields<typeof auth>(),
	],
});
