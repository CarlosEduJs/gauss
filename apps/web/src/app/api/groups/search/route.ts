import { jsonError, optionalParam, parseIntegerParam } from "@/server/api";
import { searchGroups } from "@/server/services/groups";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	try {
		const ctx = await requireDbContext();
		const params = new URL(request.url).searchParams;
		const items = await searchGroups(ctx, {
			query: optionalParam(params.get("query")),
			limit: parseIntegerParam(params.get("limit"), 20, {
				min: 1,
				max: 50,
			}),
			offset: parseIntegerParam(params.get("offset"), 0, { min: 0 }),
		});
		return Response.json({ items });
	} catch (error) {
		return jsonError(error);
	}
}
