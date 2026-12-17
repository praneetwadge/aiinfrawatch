import { NextRequest, NextResponse } from "next/server";
import { SCRAPERS, isCronAuthorized, runScraper } from "@/lib/scrapers/registry";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Manual single-provider scrape, e.g. GET /api/scrape/runpod with the cron bearer token.
export async function GET(request: NextRequest, { params }: { params: { provider: string } }) {
  if (!isCronAuthorized(request)) return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });
  if (!SCRAPERS[params.provider]) return NextResponse.json({ success: false, error: "unknown provider" }, { status: 404 });
  // A manual run gets the full function budget rather than the cron's per-provider slice.
  const result = await runScraper(params.provider, 55_000);
  return NextResponse.json(result, { status: result.success ? 200 : 500 });
}
