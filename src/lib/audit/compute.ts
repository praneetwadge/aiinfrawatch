import { GpuListing, HYPERSCALERS, getMeta, isLiveSource } from "@/lib/market-helpers";

export type Situation = "hyperscaler" | "neocloud" | "marketplace" | "unsure";
export type WorkloadType = "inference" | "batch" | "evals" | "finetuning" | "training" | "dev" | "unsure";
export type GpuFamily = "H100" | "A100" | "L40S" | "A10G" | "other";

export const GPU_FAMILIES: GpuFamily[] = ["H100", "A100", "L40S", "A10G", "other"];
export const SITUATIONS: Situation[] = ["hyperscaler", "neocloud", "marketplace", "unsure"];

export const WORKLOAD_OPTIONS: { value: WorkloadType; label: string }[] = [
  { value: "inference", label: "Real-time inference" },
  { value: "batch", label: "Batch inference" },
  { value: "evals", label: "Evals / benchmarking" },
  { value: "finetuning", label: "Fine-tuning" },
  { value: "training", label: "Training" },
  { value: "dev", label: "Dev notebooks" },
  { value: "unsure", label: "Not sure" },
];

export interface ParsedStack {
  family: GpuFamily | null;
  gpuCount: number | null;
  hours: number | null;
  situation: Situation | null;
  workload: WorkloadType | null;
}

/** Reads GPU, count, hours, provider type and workload out of free text such as "8x H100 on AWS, 720 hrs/mo". */
export function parseStackText(text: string): ParsedStack {
  const t = text.toLowerCase();

  const families: [RegExp, GpuFamily][] = [[/\bh100s?\b/, "H100"], [/\ba100s?\b/, "A100"], [/\bl40s?\b/, "L40S"], [/\ba10g?s?\b/, "A10G"]];
  const family = families.find(([re]) => re.test(t))?.[1] ?? null;

  const countMatch = t.match(/(\d+)\s*[x×]\s*(?:h100|a100|l40s?|a10g?|gpu)/) ?? t.match(/(\d+)\s+(?:h100|a100|l40s?|a10g?|gpu)s?\b/);
  const count = countMatch ? parseInt(countMatch[1], 10) : NaN;

  const hoursMatch = t.match(/(\d+)\s*(?:hours?|hrs?)\b/);
  const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : NaN;

  const situation: Situation | null =
    /\b(aws|amazon web services|gcp|google cloud|azure|oracle|oci)\b/.test(t) ? "hyperscaler" :
    /\b(coreweave|lambda|nebius|crusoe|voltage park)\b/.test(t) ? "neocloud" :
    /\b(runpod|vast\.?ai|tensordock)\b/.test(t) ? "marketplace" : null;

  const workload: WorkloadType | null =
    /\b(real-?time|serving|live inference)\b/.test(t) ? "inference" :
    /\bbatch\b/.test(t) ? "batch" :
    /\bevals?\b|\bbenchmark/.test(t) ? "evals" :
    /\bfine-?tun/.test(t) ? "finetuning" :
    /\btraining\b/.test(t) ? "training" :
    /\b(notebooks?|dev)\b/.test(t) ? "dev" : null;

  return {
    family,
    gpuCount: count > 0 && count <= 10000 ? count : null,
    hours: hours > 0 && hours <= 8760 ? hours : null,
    situation,
    workload,
  };
}

export interface ComputedResult {
  recommendation: GpuListing;
  /** The alternative is a 1- or 3-year committed rate, not on-demand. */
  isCommittedRate: boolean;
  /** Month the alternative's rate card was checked; absent when it is a live API price. */
  rateCardAsOf?: string;
  currentMonthly: number | null;
  recommendedMonthly: number;
  instanceCount: number;
  savings: number | null;
  savingsPct: number | null;
  currentRatePerHour: number | null;
  floorRatePerHour: number;
  /** The bill's implied per-GPU rate is far above the whole market: GPU count or hours were probably misread. */
  sizingSuspect: boolean;
  gpuCount: number;
  hours: number;
  workloadLabel: string;
}

/**
 * Compares a GPU workload with the cheapest reliable market listing for the same GPU family.
 * The alternative prefers on-demand listings so it compares like with like; a committed
 * (reserved) rate is used only when no reliable on-demand listing exists, and is flagged.
 * Within each, live API prices win over hand-transcribed rate cards. Spot is never used.
 */
export function computeResult(
  listings: GpuListing[], family: GpuFamily, gpuCount: number, hours: number,
  situation: Situation, workload: WorkloadType, billedMonthly?: number,
): ComputedResult | null {
  const familyListings = family === "other" ? listings : listings.filter(l => l.gpu_model.toUpperCase().includes(family));
  if (!familyListings.length) return null;

  const safeGpu = gpuCount > 0 ? gpuCount : 1;
  const safeHrs = hours > 0 ? hours : 720;
  const gpusPerInstance = (listing: GpuListing) => listing.gpu_count || 1;
  const instancesNeeded = (listing: GpuListing) => Math.ceil(safeGpu / gpusPerInstance(listing));
  const capacityRate = (listing: GpuListing) => listing.price_per_hour * instancesNeeded(listing);
  const byPrice = (a: GpuListing, b: GpuListing) => capacityRate(a) - capacityRate(b);
  const reliable = familyListings.filter(l => l.availability === "high" && l.pricing_type !== "spot");
  const preferLive = (pool: GpuListing[]) => pool.find(l => isLiveSource(l.provider)) ?? pool[0];
  const onDemand = reliable.filter(l => l.pricing_type === "on-demand").sort(byPrice);
  const committed = reliable.filter(l => l.pricing_type !== "on-demand").sort(byPrice);
  const recommendation = preferLive(onDemand) ?? preferLive(committed);
  if (!recommendation) return null;

  let baselinePool: GpuListing[] = [];
  if (situation === "hyperscaler" || situation === "unsure") baselinePool = familyListings.filter(l => HYPERSCALERS.includes(l.provider.toLowerCase()));
  else if (situation === "neocloud") baselinePool = familyListings.filter(l => getMeta(l.provider).cat === "Neocloud");
  else if (situation === "marketplace") baselinePool = familyListings.filter(l => getMeta(l.provider).cat === "Marketplace");
  const baseline = baselinePool.filter(l => l.pricing_type === "on-demand").sort(byPrice)[0] ?? null;

  const currentMonthly = billedMonthly != null && billedMonthly > 0
    ? billedMonthly
    : baseline ? capacityRate(baseline) * safeHrs : null;

  const floorRatePerHour = recommendation.price_per_hour / gpusPerInstance(recommendation);
  const recommendedMonthly = capacityRate(recommendation) * safeHrs;
  const currentRatePerHour = currentMonthly != null ? currentMonthly / (safeGpu * safeHrs) : null;

  const observedMax = Math.max(...familyListings.map(l => capacityRate(l) / safeGpu));
  const sizingSuspect = currentRatePerHour != null && observedMax > 0 && currentRatePerHour > observedMax * 4;
  const savings = !sizingSuspect && currentMonthly && currentMonthly > recommendedMonthly ? currentMonthly - recommendedMonthly : null;

  return {
    recommendation,
    isCommittedRate: recommendation.pricing_type !== "on-demand",
    rateCardAsOf: isLiveSource(recommendation.provider) ? undefined : getMeta(recommendation.provider).asOf ?? "unknown date",
    currentMonthly,
    recommendedMonthly,
    instanceCount: instancesNeeded(recommendation),
    savings,
    savingsPct: currentMonthly && savings ? Math.round((savings / currentMonthly) * 100) : null,
    currentRatePerHour,
    floorRatePerHour,
    sizingSuspect,
    gpuCount: safeGpu,
    hours: safeHrs,
    workloadLabel: WORKLOAD_OPTIONS.find(w => w.value === workload)?.label ?? "this workload",
  };
}
