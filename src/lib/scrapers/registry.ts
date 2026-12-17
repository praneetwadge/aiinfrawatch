import type { GpuListing } from "@/types";

type Scraper = () => Promise<{ listings?: GpuListing[] }>;

// Run order and time budget for each provider. AWS's regional catalog is far
// larger than the others, so it gets a longer budget.
export const SCRAPERS: Record<string, { load: () => Promise<Scraper>; timeoutMs: number }> = {
  aws:         { load: () => import("./aws").then(m => m.scrapeAWS), timeoutMs: 25_000 },
  azure:       { load: () => import("./azure").then(m => m.scrapeAzure), timeoutMs: 8_000 },
  gcp:         { load: () => import("./gcp").then(m => m.scrapeGCP), timeoutMs: 8_000 },
  oci:         { load: () => import("./oci").then(m => m.scrapeOCI), timeoutMs: 8_000 },
  ibm:         { load: () => import("./ibm").then(m => m.scrapeIBM), timeoutMs: 8_000 },
  coreweave:   { load: () => import("./coreweave").then(m => m.scrapeCoreWeave), timeoutMs: 8_000 },
  lambda:      { load: () => import("./lambda").then(m => m.scrapeLambdaLabs), timeoutMs: 8_000 },
  nebius:      { load: () => import("./nebius").then(m => m.scrapeNebius), timeoutMs: 8_000 },
  paperspace:  { load: () => import("./paperspace").then(m => m.scrapePaperspace), timeoutMs: 8_000 },
  crusoe:      { load: () => import("./crusoe").then(m => m.scrapeCrusoe), timeoutMs: 8_000 },
  gmi:         { load: () => import("./gmi").then(m => m.scrapeGMI), timeoutMs: 8_000 },
  voltagepark: { load: () => import("./voltagepark").then(m => m.scrapeVoltagePark), timeoutMs: 8_000 },
  runpod:      { load: () => import("./runpod").then(m => m.scrapeRunPod), timeoutMs: 8_000 },
  vastai:      { load: () => import("./vastai").then(m => m.scrapeVastAi), timeoutMs: 8_000 },
  tensordock:  { load: () => import("./tensordock").then(m => m.scrapeTensorDock), timeoutMs: 8_000 },
};

/** Runs one scraper within its time budget and upserts what it found. */
export async function runScraper(provider: string, timeoutMs = SCRAPERS[provider]?.timeoutMs ?? 8_000) {
  const entry = SCRAPERS[provider];
  if (!entry) return { provider, success: false, error: "unknown provider" };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const scrape = await entry.load();
    const result = await Promise.race([
      scrape(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), timeoutMs); }),
    ]);
    const listings = result.listings ?? [];
    if (listings.length) {
      const { upsertGpuListings } = await import("@/lib/db/queries");
      await upsertGpuListings(listings);
    }
    return { provider, success: true, count: listings.length };
  } catch (error) {
    return { provider, success: false, error: error instanceof Error ? error.message : String(error) };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Vercel cron sends "Authorization: Bearer $CRON_SECRET" when CRON_SECRET is set.
 * Without the variable the routes stay open, so set it in Vercel.
 */
export function isCronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  return !secret || request.headers.get("authorization") === `Bearer ${secret}`;
}
