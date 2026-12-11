import { ENV } from "@/env";
import { getDailyChallengeForCron } from "@/server/services/daily-challenge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: Request): boolean {
	const authorization = request.headers.get("authorization");
	const secretHeader = request.headers.get("x-cron-secret");
	return (
		authorization === `Bearer ${ENV.CRON_SECRET}` ||
		secretHeader === ENV.CRON_SECRET
	);
}

async function handle(request: Request): Promise<Response> {
	if (!isAuthorized(request)) {
		return Response.json({ error: "unauthorized" }, { status: 401 });
	}

	const date = new URL(request.url).searchParams.get("date") ?? undefined;
	if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
		return Response.json({ error: "invalid_date" }, { status: 422 });
	}
	const challenge = await getDailyChallengeForCron(date ? { date } : {});
	return Response.json({ challenge });
}

export async function GET(request: Request) {
	return handle(request);
}

export async function POST(request: Request) {
	return handle(request);
}
