import { NextRequest, NextResponse } from "next/server";
import { SCRAPERS, isCronAuthorized, runScraper } from "@/lib/scrapers/registry";

export const dynamic = "force-dynamic";
// Per-invocation duration ceiling (Hobby max). The daily schedule lives in vercel.json.
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request)) return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });

  const results = [];
  for (const provider of Object.keys(SCRAPERS)) results.push(await runScraper(provider));

  return NextResponse.json({
    success: results.some(result => result.success),
    results,
    total_listings: results.reduce((sum, result) => sum + (result.count ?? 0), 0),
  });
}

export const POST = GET;
