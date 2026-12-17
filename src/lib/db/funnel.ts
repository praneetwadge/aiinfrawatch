// @ts-nocheck
// Service-role writes to the locked-down funnel tables: audit_observations
// (anonymized bill economics) and events (funnel instrumentation). Both have
// RLS enabled with zero policies — only supabaseAdmin can touch them.
//
// Every function here is best-effort: a logging failure must never break the
// audit UX for the visitor. Errors are caught and logged server-side only.
import { supabaseAdmin } from "./supabase";

export interface AuditObservationInput {
  session_id?: string | null;
  input_mode: "describe" | "bill" | "manual";
  gpu_type: string;
  current_provider?: string | null;
  region?: string | null;
  pricing_type?: string | null;
  effective_rate_usd_hr?: number | null;
  gpu_count?: number | null;
  monthly_spend_usd?: number | null;
  workload_class?: string | null;
  reliable_floor_usd_hr: number;
  overpay_pct?: number | null;
  recommended_provider?: string | null;
  recommended_rate_usd_hr?: number | null;
}

export async function recordAuditObservation(obs: AuditObservationInput): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from("audit_observations").insert({
      session_id: obs.session_id || null,
      input_mode: obs.input_mode,
      gpu_type: obs.gpu_type,
      current_provider: obs.current_provider || null,
      region: obs.region || null,
      pricing_type: obs.pricing_type || null,
      effective_rate_usd_hr: obs.effective_rate_usd_hr ?? null,
      gpu_count: obs.gpu_count ?? null,
      monthly_spend_usd: obs.monthly_spend_usd ?? null,
      workload_class: obs.workload_class || null,
      reliable_floor_usd_hr: obs.reliable_floor_usd_hr,
      overpay_pct: obs.overpay_pct ?? null,
      recommended_provider: obs.recommended_provider || null,
      recommended_rate_usd_hr: obs.recommended_rate_usd_hr ?? null,
    });
    if (error) console.error("[audit_observations] insert error:", error.message);
  } catch (err) {
    console.error("[audit_observations] insert exception:", err);
  }
}

export type EventName = "audit_run" | "overpay_shown";

export interface EventInput {
  session_id?: string | null;
  event_name: EventName;
  kind?: string | null;
  meta?: Record<string, unknown> | null;
}

export async function recordEvent(evt: EventInput): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from("events").insert({
      session_id: evt.session_id || null,
      event_name: evt.event_name,
      kind: evt.kind || null,
      meta: evt.meta ?? null,
    });
    if (error) console.error("[events] insert error:", error.message);
  } catch (err) {
    console.error("[events] insert exception:", err);
  }
}
