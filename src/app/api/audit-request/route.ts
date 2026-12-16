import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { inquiryOfferings } from "@/lib/studio-inquiry";
import { supabaseAdmin } from "@/lib/db/supabase";

const legacySchema = z.object({
  email: z.string().email("Valid work email required"),
  monthlySpend: z.string().min(1, "Monthly spend is required"),
  stack: z.string().optional(),
  workload: z.string().min(1, "Workload type is required"),
  notes: z.string().optional(),
  source: z.enum(["cost-audit", "load-balancer"]),
});

const inquirySchema = z.object({
  source: z.literal("studio-inquiry"),
  email: z.string().trim().max(254).email("Enter a valid email address"),
  offering: z.enum(inquiryOfferings).optional(),
  budget: z.string().trim().max(120).optional(),
  workload: z.string().trim().min(1, "Describe your project or workload").max(1500),
  context: z.string().trim().max(1000).optional(),
});

const requestSchema = z.union([inquirySchema, legacySchema]);
const bodyLimit = 16 * 1024;
const windowMs = 10 * 60 * 1000;
const buckets = new Map<string, { count: number; expiresAt: number }>();

function limitInquiry(request: NextRequest) {
  const now = Date.now();
  const address = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || "local";
  const bucket = buckets.get(address);
  if (bucket && bucket.expiresAt > now) {
    if (bucket.count >= 5) return Math.ceil((bucket.expiresAt - now) / 1000);
    bucket.count += 1;
    return 0;
  }

  if (buckets.size >= 1000) {
    for (const [key, entry] of buckets) {
      if (entry.expiresAt <= now) buckets.delete(key);
    }
    if (buckets.size >= 1000) return 60;
  }
  buckets.set(address, { count: 1, expiresAt: now + windowMs });
  return 0;
}

function fail(error: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ success: false, error }, { status, headers });
}

export async function POST(request: NextRequest) {
  const reader = request.body?.getReader();
  if (!reader) return fail("Invalid JSON", 400);
  const decoder = new TextDecoder();
  let size = 0;
  let raw = "";

  let body: unknown;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > bodyLimit) {
        await reader.cancel();
        return fail("Request is too large", 413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(raw + decoder.decode());
  } catch {
    return fail("Invalid JSON", 400);
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.errors[0]?.message ?? "Validation error", 422);

  const data = parsed.data;
  let row;
  if (data.source === "studio-inquiry") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host") ?? request.nextUrl.host;
    const protocol = request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.slice(0, -1);
    if (origin && origin !== `${protocol}://${host}`) return fail("Invalid request origin", 403);
    const retryAfter = limitInquiry(request);
    if (retryAfter) return fail("Too many inquiries. Please try again shortly.", 429, { "Retry-After": String(retryAfter) });

    // The existing table restricts source to cost-audit/load-balancer.
    row = {
      email: data.email,
      monthly_spend: "Not provided",
      stack: data.offering ?? null,
      workload: data.workload,
      notes: ["Studio inquiry", data.budget && `Budget: ${data.budget}`, data.context && `Estimate: ${data.context}`].filter(Boolean).join("\n"),
      source: "cost-audit",
    };
  } else {
    row = {
      email: data.email,
      monthly_spend: data.monthlySpend,
      stack: data.stack || null,
      workload: data.workload,
      notes: data.notes || null,
      source: data.source,
    };
  }

  const { error } = await supabaseAdmin.from("audit_requests").insert(row);
  if (error) {
    console.error("[audit-request] Supabase insert error:", error.message);
    return fail("Failed to save request. Please try again.", 500);
  }

  return NextResponse.json({ success: true, email: data.email });
}
