import type { CosmeticKind } from "@gauss/db";
import { jsonError, optionalParam } from "@/server/api";
import { listCosmeticsCatalogWithOwnership } from "@/server/services/gamification";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_KINDS = new Set<CosmeticKind>([
	"avatar",
	"badge",
	"medal",
	"frame",
	"title",
	"reward_icon",
	"profile_background",
	"rank",
]);

export async function GET(request: Request) {
	try {
		const ctx = await requireDbContext();
		const { searchParams } = new URL(request.url);
		const rawKind = optionalParam(searchParams.get("kind"));
		const kind =
			rawKind && ALLOWED_KINDS.has(rawKind as CosmeticKind)
				? (rawKind as CosmeticKind)
				: undefined;

		const items = await listCosmeticsCatalogWithOwnership(ctx, { kind });
		return Response.json({ items });
	} catch (error) {
		return jsonError(error);
	}
}
