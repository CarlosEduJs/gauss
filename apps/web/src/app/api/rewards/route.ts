import { jsonError, optionalParam, parseIntegerParam } from "@/server/api";
import { listPlayerRewardHistory } from "@/server/services/gamification";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	try {
		const ctx = await requireDbContext();
		const { searchParams } = new URL(request.url);
		const cursor = optionalParam(searchParams.get("cursor"));
		const limit = parseIntegerParam(searchParams.get("limit"), 20, {
			min: 1,
			max: 50,
		});
		const rawCurrency = optionalParam(searchParams.get("currency"));
		const currency =
			rawCurrency === "sparks" || rawCurrency === "xp"
				? rawCurrency
				: undefined;

		const page = await listPlayerRewardHistory(ctx, {
			cursor,
			limit,
			currency,
		});
		return Response.json(page);
	} catch (error) {
		return jsonError(error);
	}
}
