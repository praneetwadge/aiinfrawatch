// Fire-and-forget funnel logging. A logging failure must never affect the page.

function sessionId(): string {
  try {
    let id = window.sessionStorage.getItem("aiw_sid");
    if (!id) {
      id = crypto.randomUUID?.() ?? `${Date.now()}${Math.random().toString(36).slice(2)}`;
      window.sessionStorage.setItem("aiw_sid", id);
    }
    return id;
  } catch {
    return "";
  }
}

function send(path: string, body: Record<string, unknown>) {
  try {
    fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, session_id: sessionId() }),
      keepalive: true,
    }).catch(() => {});
  } catch { /* ignore */ }
}

export function logEvent(event_name: "audit_run" | "overpay_shown", kind?: string, meta?: Record<string, unknown>) {
  send("/api/event", { event_name, kind, meta });
}

export function logAuditObservation(payload: {
  input_mode: "bill";
  gpu_type: string;
  current_provider?: string;
  region?: string;
  pricing_type?: string;
  effective_rate_usd_hr?: number | null;
  gpu_count: number;
  monthly_spend_usd?: number | null;
  workload_class: string;
  reliable_floor_usd_hr: number;
  overpay_pct?: number | null;
  recommended_provider?: string;
  recommended_rate_usd_hr?: number | null;
}) {
  send("/api/audit-observation", payload);
}
