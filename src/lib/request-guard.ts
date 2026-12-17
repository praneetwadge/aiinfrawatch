import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/db/supabase";

export function fail(error: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ success: false, error }, { status, headers });
}

/** Browsers always send Origin on cross-site POSTs. Reject any that don't match this host. */
export function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** One-way hash for rate-limit buckets, so raw addresses and emails are never stored. */
export function hashKey(value: string) {
  return createHash("sha256").update(`${process.env.RATE_LIMIT_SALT ?? "aiinfrawatch"}:${value}`).digest("hex").slice(0, 32);
}

/** Hashed client address. */
export function clientKey(request: NextRequest) {
  const address = (request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-forwarded-for") ?? request.headers.get("x-real-ip") ?? "")
    .split(",")[0].trim() || "unknown";
  return hashKey(address);
}

/** Reads a request body as text, refusing anything over maxBytes without buffering it all. */
export async function readBody(request: NextRequest, maxBytes: number): Promise<{ text: string } | { error: "too_large" | "empty" }> {
  const declared = Number(request.headers.get("content-length"));
  if (declared > maxBytes) return { error: "too_large" };
  const reader = request.body?.getReader();
  if (!reader) return { error: "empty" };
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return { error: "too_large" };
    }
    text += decoder.decode(value, { stream: true });
  }
  return { text: text + decoder.decode() };
}

const memoryBuckets = new Map<string, number[]>();

function memoryLimit(bucket: string, limit: number, windowMs: number) {
  const now = Date.now();
  const hits = (memoryBuckets.get(bucket) ?? []).filter(time => time > now - windowMs);
  if (hits.length >= limit) return Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
  hits.push(now);
  memoryBuckets.set(bucket, hits);
  if (memoryBuckets.size > 5000) memoryBuckets.clear();
  return 0;
}

/**
 * Sliding-window limit shared across serverless instances via the rate_limit_hits table.
 * Falls back to a per-instance memory window if the table is unavailable.
 * Returns 0 when allowed, otherwise the number of seconds to wait.
 */
export async function rateLimit(bucket: string, limit: number, windowMs: number): Promise<number> {
  const now = Date.now();
  const since = new Date(now - windowMs).toISOString();
  const { data, count, error } = await supabaseAdmin
    .from("rate_limit_hits")
    .select("created_at", { count: "exact" })
    .eq("bucket", bucket)
    .gte("created_at", since)
    .order("created_at", { ascending: true })
    .limit(1);
  if (error) return memoryLimit(bucket, limit, windowMs);

  if ((count ?? 0) >= limit) {
    const oldest = data?.[0]?.created_at ? Date.parse(data[0].created_at) : now;
    return Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
  }

  const { error: insertError } = await supabaseAdmin.from("rate_limit_hits").insert({ bucket });
  if (insertError) return memoryLimit(bucket, limit, windowMs);
  // Drop hits older than a day. Query builders run only when awaited or then'd.
  supabaseAdmin.from("rate_limit_hits").delete().lt("created_at", new Date(now - 86_400_000).toISOString()).then(() => {}, () => {});
  return 0;
}
