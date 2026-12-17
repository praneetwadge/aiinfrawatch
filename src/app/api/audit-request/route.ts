import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { inquiryOfferings } from "@/lib/studio-inquiry";
import { supabaseAdmin } from "@/lib/db/supabase";
import { clientKey, fail, hashKey, isSameOrigin, rateLimit, readBody } from "@/lib/request-guard";

// Studio project inquiries from the homepage planner and "Discuss your project" form.
const inquirySchema = z.object({
  source: z.literal("studio-inquiry"),
  email: z.string().trim().max(254).email("Enter a valid email address"),
  offering: z.enum(inquiryOfferings).optional(),
  recommendation: z.string().trim().max(200).optional(),
  budget: z.string().trim().max(120).optional(),
  workload: z.string().trim().min(1, "Describe your project or workload").max(1500),
  context: z.string().trim().max(1500).optional(),
});

const WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return fail("Invalid request origin", 403);

  const body = await readBody(request, 16 * 1024);
  if ("error" in body) return fail(body.error === "too_large" ? "Request is too large" : "Invalid JSON", body.error === "too_large" ? 413 : 400);

  let json: unknown;
  try {
    json = JSON.parse(body.text);
  } catch {
    return fail("Invalid JSON", 400);
  }
  const parsed = inquirySchema.safeParse(json);
  if (!parsed.success) return fail(parsed.error.errors[0]?.message ?? "Validation error", 422);
  const data = parsed.data;

  const retryAfter = Math.max(
    await rateLimit(`inquiry:ip:${clientKey(request)}`, 5, WINDOW_MS),
    await rateLimit(`inquiry:email:${hashKey(data.email.toLowerCase())}`, 3, WINDOW_MS),
  );
  if (retryAfter) return fail("Too many inquiries. Please try again shortly.", 429, { "Retry-After": String(retryAfter) });

  const row = {
    email: data.email,
    monthly_spend: "Not provided",
    stack: data.offering ?? null,
    workload: data.workload,
    source: "studio-inquiry",
    offering: data.offering ?? null,
    recommendation: data.recommendation ?? null,
    budget: data.budget ?? null,
    context: data.context ?? null,
    notes: null,
  };

  let { error } = await supabaseAdmin.from("audit_requests").insert(row);
  // Until migration 009 is applied the table rejects the new source and columns.
  // Save the inquiry in the legacy shape rather than lose it.
  if (error && (error.code === "23514" || error.code === "42703" || error.code === "PGRST204")) {
    console.warn("[audit-request] migration 009 not applied; saving legacy row:", error.message);
    ({ error } = await supabaseAdmin.from("audit_requests").insert({
      email: data.email,
      monthly_spend: "Not provided",
      stack: data.offering ?? null,
      workload: data.workload,
      notes: ["Studio inquiry", data.recommendation && `Recommendation: ${data.recommendation}`, data.budget && `Budget: ${data.budget}`, data.context && `Planner: ${data.context}`]
        .filter(Boolean).join("\n"),
      source: "cost-audit",
    }));
  }
  if (error) {
    console.error("[audit-request] Supabase insert error:", error.message);
    return fail("Failed to save your inquiry. Please try again.", 500);
  }

  return NextResponse.json({ success: true });
}
