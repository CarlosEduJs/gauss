import { jsonError, optionalParam, parseIntegerParam } from "@/server/api";
import { getExerciseHistory } from "@/server/services/history";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
	try {
		const ctx = await requireDbContext();
		const params = new URL(request.url).searchParams;
		const page = await getExerciseHistory(ctx, {
			cursor: optionalParam(params.get("cursor")),
			limit: parseIntegerParam(params.get("limit"), 20, {
				min: 1,
				max: 100,
			}),
			skillId: optionalParam(params.get("skillId")),
			generatorId: optionalParam(params.get("generatorId")),
		});
		return Response.json(page);
	} catch (error) {
		return jsonError(error);
	}
}
