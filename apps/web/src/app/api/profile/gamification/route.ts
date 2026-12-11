import { jsonError } from "@/server/api";
import { getGamificationProfile } from "@/server/services/gamification";
import { requireDbContext } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
	try {
		const ctx = await requireDbContext();
		const profile = await getGamificationProfile(ctx);
		return Response.json(profile);
	} catch (error) {
		return jsonError(error);
	}
}
