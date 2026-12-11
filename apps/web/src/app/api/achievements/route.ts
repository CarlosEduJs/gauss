import { jsonError } from "@/server/api";
import { listAchievements } from "@/server/services/achievements";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
	try {
		const ctx = await requireDbContext();
		const items = await listAchievements(ctx);
		return Response.json({ items, nextCursor: null });
	} catch (error) {
		return jsonError(error);
	}
}
