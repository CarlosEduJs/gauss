import { jsonError } from "@/server/api";
import { getDuelState } from "@/server/services/duels";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
	_request: Request,
	context: { params: Promise<{ duelId: string }> },
) {
	try {
		const ctx = await requireDbContext();
		const { duelId } = await context.params;
		const data = await getDuelState(ctx, { duelId });
		return Response.json(data);
	} catch (error) {
		return jsonError(error);
	}
}
