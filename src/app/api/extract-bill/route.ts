import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { GPU_FAMILIES, SITUATIONS, WORKLOAD_OPTIONS } from "@/lib/audit/compute";
import { MAX_CSV_CHARS, MAX_EXTRACT_BODY_BYTES, MAX_PDF_BYTES } from "@/lib/bill-limits";
import { clientKey, fail, isSameOrigin, rateLimit, readBody } from "@/lib/request-guard";

export const maxDuration = 60;

// Haiku for CSV (cheap, fast); Sonnet for PDF document vision.
const MODEL_CSV = "claude-haiku-4-5-20251001";
const MODEL_PDF = "claude-sonnet-4-6";

const SYSTEM = `You are a cloud billing analyst. Extract GPU compute line items from cloud bills (AWS, GCP, Azure) and return ONLY a JSON object — no prose, no markdown, no explanation.

Return this exact shape:
{
  "family": "H100" | "A100" | "L40S" | "A10G" | "other",
  "gpuCount": number,
  "hoursPerMonth": number,
  "situation": "hyperscaler" | "neocloud" | "marketplace" | "unsure",
  "workload": "inference" | "batch" | "evals" | "finetuning" | "training" | "dev" | "unsure",
  "monthlySpend": number,
  "provider": string,
  "confidence": "high" | "medium" | "low"
}

Rules:
- family: map instance types to GPU family. p4d/p4de/a2-highgpu/ND96asr/a2-ultragpu = A100. p5/ND H100/NCads_H100 = H100. g5/NC A10/a10 = A10G. L40S = L40S. Unknown = other.
- gpuCount: total GPUs across all matching instances (instance GPU count × instance count). e.g. p4d.24xlarge has 8 A100s. This MUST be > 0 if any GPU line item exists — never return 0 when monthlySpend > 0. If you cannot determine the count, estimate from spend and a typical $2-4/GPU-hr rate, and mark confidence "low".
- hoursPerMonth: DO NOT extract from managed service lines (SageMaker, AML, Vertex AI Training, AML Compute). Use ONLY raw VM/instance hours for the primary GPU instance type (EC2, Azure VM, GCE). If only managed service hours are visible, return 720.
- monthlySpend: sum ONLY raw GPU instance charges (EC2 GPU line items + raw Azure VM GPU line items + GCE GPU line items). DO NOT include managed service wrappers (SageMaker, AML Compute, Vertex AI Training) — these bill the same underlying hardware at a markup. Exclude storage, networking, support, discounts/credits.
- situation: AWS/GCP/Azure/IBM/Oracle = hyperscaler. CoreWeave/Lambda/Nebius = neocloud. RunPod/Vast.ai = marketplace.
- workload: infer from service names. SageMaker Training/Vertex AI Training = training. Endpoint/Prediction/Online = inference. Default = unsure.
- provider: short name e.g. "AWS", "GCP", "Azure"
- confidence: high if you found clear GPU line items, medium if inferred, low if uncertain

If multiple GPU types appear, use the dominant one by spend.
If no GPU spend found, return { "error": "no_gpu_found" }.`;

const requestSchema = z.union([
  z.object({ text: z.string().min(1).max(MAX_CSV_CHARS), fileName: z.string().max(255).optional() }),
  z.object({
    base64: z.string().min(1).max(Math.ceil(MAX_PDF_BYTES / 3) * 4),
    mediaType: z.literal("application/pdf"),
    fileName: z.string().max(255).optional(),
  }),
]);

const positive = (fallback: number) => z.preprocess(v => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}, z.number());

const extractedSchema = z.object({
  family: z.enum(GPU_FAMILIES as [string, ...string[]]).catch("other"),
  gpuCount: positive(1).transform(n => Math.max(1, Math.round(n))),
  hoursPerMonth: positive(720).transform(n => Math.min(n, 8760)),
  situation: z.enum(SITUATIONS as [string, ...string[]]).catch("unsure"),
  workload: z.enum(WORKLOAD_OPTIONS.map(w => w.value) as [string, ...string[]]).catch("unsure"),
  monthlySpend: z.preprocess(v => Number(v), z.number().finite().nonnegative()).catch(0),
  provider: z.string().trim().max(60).catch("Unknown"),
  confidence: z.enum(["high", "medium", "low"]).catch("low"),
});

// Tolerate code fences or stray prose around the JSON object.
function parseModelJson(raw: string): unknown {
  let s = raw.replace(/```json|```/g, "").trim();
  const open = s.indexOf("{");
  const close = s.lastIndexOf("}");
  if (open !== -1 && close > open) s = s.slice(open, close + 1);
  return JSON.parse(s);
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail("forbidden", 403);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("[extract-bill] ANTHROPIC_API_KEY is not set");
    return fail("config", 503);
  }

  const body = await readBody(req, MAX_EXTRACT_BODY_BYTES);
  if ("error" in body) return fail(body.error === "too_large" ? "too_large" : "bad_request", body.error === "too_large" ? 413 : 400);

  let json: unknown;
  try {
    json = JSON.parse(body.text);
  } catch {
    return fail("bad_request", 400);
  }
  const parsed = requestSchema.safeParse(json);
  if (!parsed.success) {
    const tooLarge = parsed.error.issues.some(issue => issue.code === "too_big");
    return fail(tooLarge ? "too_large" : "bad_request", tooLarge ? 413 : 400);
  }

  // Each extraction is a paid model call, so it is limited per visitor and overall.
  const key = clientKey(req);
  const retryAfter = Math.max(
    await rateLimit(`extract:ip:${key}`, 6, 10 * 60 * 1000),
    await rateLimit(`extract:ip-day:${key}`, 25, 24 * 60 * 60 * 1000),
    await rateLimit("extract:all-day", 400, 24 * 60 * 60 * 1000),
  );
  if (retryAfter) return fail("rate_limited", 429, { "Retry-After": String(retryAfter) });

  const input = parsed.data as { text?: string; base64?: string; fileName?: string };
  const isPdf = !!input.base64;
  const model = isPdf ? MODEL_PDF : MODEL_CSV;
  const userContent = isPdf
    ? [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: input.base64 } },
        { type: "text", text: `Extract GPU billing data from this cloud bill PDF: ${input.fileName ?? "bill.pdf"}` },
      ]
    : [{ type: "text", text: `Extract GPU billing data from this cloud bill:\n\nFilename: ${input.fileName ?? "bill.csv"}\n\n${input.text}` }];

  let response: Response;
  try {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: 1024, system: SYSTEM, messages: [{ role: "user", content: userContent }] }),
    });
  } catch (error) {
    console.error("[extract-bill] fetch failed:", error instanceof Error ? error.message : error);
    return fail("upstream", 502);
  }
  if (!response.ok) {
    console.error("[extract-bill] Anthropic", model, response.status, (await response.text().catch(() => "")).slice(0, 400));
    return fail("upstream", 502);
  }

  const data = await response.json();
  const raw: string = Array.isArray(data?.content)
    ? data.content.filter((block: { type?: string }) => block?.type === "text").map((block: { text: string }) => block.text).join("\n")
    : "";

  let extracted: unknown;
  try {
    extracted = parseModelJson(raw);
  } catch {
    console.error("[extract-bill] model did not return JSON:", raw.slice(0, 400));
    return fail("parse", 502);
  }
  if ((extracted as { error?: string })?.error === "no_gpu_found") return fail("no_gpu_found", 422);

  const result = extractedSchema.safeParse(extracted);
  if (!result.success) return fail("parse", 502);
  return NextResponse.json({ success: true, data: result.data });
}
