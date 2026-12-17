import { NextRequest, NextResponse } from "next/server";
import { isSameOrigin, readBody } from "@/lib/request-guard";
import { z } from "zod";
import { recordEvent, type EventInput } from "@/lib/db/funnel";

const schema = z.object({
  session_id: z.string().optional(),
  event_name: z.enum(["audit_run", "overpay_shown"]),
  kind: z.string().optional(),
  meta: z.record(z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ success: false, error: "Invalid request origin" }, { status: 403 });
  const raw = await readBody(request, 8 * 1024);
  if ("error" in raw) return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  let body: unknown;
  try {
    body = JSON.parse(raw.text);
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: "Validation error" }, { status: 422 });
  }

  await recordEvent(parsed.data as EventInput);

  // Always 200 — instrumentation must never block the UI.
  return NextResponse.json({ success: true });
}
