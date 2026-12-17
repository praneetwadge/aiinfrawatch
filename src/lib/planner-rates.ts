import { getMeta, isLiveSource, type GpuListing } from "@/lib/market-helpers";

export interface PlannerGpuRate {
  name: string;
  memory: number;
  /** USD per hour for the smallest bookable instance in this listing. */
  instanceRate: number;
  gpuCount: number;
  provider: string;
  region: string;
  /** Month a hand-transcribed rate card was checked; absent for live API prices. */
  rateCardAsOf?: string;
}

// GPUs the planner sizes against, smallest memory first. Prices come from the daily scrape.
const PLANNER_GPUS: { name: string; memory: number; match: RegExp; exclude?: RegExp }[] = [
  { name: "RTX 4090", memory: 24, match: /\b4090\b/ },
  { name: "RTX 5090", memory: 32, match: /\b5090\b/ },
  { name: "L40S", memory: 48, match: /\bL40S\b/ },
  { name: "A100 80GB", memory: 80, match: /\bA100\b.*\b80\s?GB\b/ },
  { name: "H100 80GB", memory: 80, match: /\bH100\b/ },
  { name: "RTX PRO 6000", memory: 96, match: /\bRTX PRO 6000\b/, exclude: /\bMIG\b/ },
];

/** Cheapest reliable on-demand listing per planner GPU, preferring live API prices over transcribed rate cards. */
export function plannerGpuRates(listings: GpuListing[]): PlannerGpuRate[] {
  return PLANNER_GPUS.flatMap(gpu => {
    const candidates = listings
      .filter(l => gpu.match.test(l.gpu_model.toUpperCase()) && !gpu.exclude?.test(l.gpu_model.toUpperCase()) && l.pricing_type === "on-demand" && l.availability === "high" && l.price_per_hour > 0)
      .sort((a, b) => a.price_per_hour - b.price_per_hour);
    const best = candidates.find(l => isLiveSource(l.provider)) ?? candidates[0];
    if (!best) return [];
    const meta = getMeta(best.provider);
    return [{
      name: gpu.name, memory: gpu.memory, instanceRate: best.price_per_hour, gpuCount: best.gpu_count || 1,
      provider: meta.short, region: best.region,
      rateCardAsOf: meta.source === "live" ? undefined : meta.asOf ?? "unknown date",
    }];
  });
}

// Published rates with no scraper behind them. Check and update together.
export const PUBLISHED_RATES_CHECKED = "December 16, 2026";

export const MODEL_API_RATES = [
  { name: "GPT-5.4 mini", provider: "OpenAI", input: 0.75, output: 4.5, openWeights: false, source: "https://developers.openai.com/api/docs/models/gpt-5.4-mini" },
  { name: "Claude Sonnet 5.5", provider: "Anthropic", input: 2, output: 10, openWeights: false, source: "https://platform.claude.com/docs/en/about-claude/pricing" },
  { name: "gpt-oss-120b", provider: "Fireworks", input: 0.15, output: 0.6, openWeights: true, source: "https://fireworks.ai/pricing" },
] as const;

export const NETWORK_STORAGE_RATE = { provider: "Runpod", perGbMonth: 0.07, detail: "First 1 TB", source: "https://docs.runpod.io/storage/network-volumes" } as const;
