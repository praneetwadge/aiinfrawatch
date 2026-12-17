"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { computeResult } from "@/lib/audit/compute";
import type { BillState } from "@/lib/audit/use-bill-extraction";
import { logAuditObservation, logEvent } from "@/lib/client/telemetry";
import { fmtMoney, fmtP, getMeta, type GpuListing } from "@/lib/market-helpers";
import InquiryFields from "./InquiryFields";
import styles from "@/app/studio.module.css";

export default function BillAudit({ bill, listings, onClear, inquiry }: {
  bill: Exclude<BillState, { status: "idle" }>;
  listings: GpuListing[];
  onClear: () => void;
  inquiry: ReactNode;
}) {
  const data = bill.status === "done" ? bill.data : null;
  const result = useMemo(() => data && data.family !== "other"
    ? computeResult(listings, data.family, data.gpuCount, data.hoursPerMonth, data.situation, data.workload, data.monthlySpend || undefined)
    : null, [data, listings]);

  const runId = bill.status === "done" ? bill.id : null;
  useEffect(() => {
    if (runId == null || !data) return;
    logEvent("audit_run", "bill");
    if (!result) return;
    const alternative = getMeta(result.recommendation.provider).short;
    logAuditObservation({
      input_mode: "bill",
      gpu_type: data.family,
      current_provider: data.provider,
      region: result.recommendation.region,
      pricing_type: result.recommendation.pricing_type,
      effective_rate_usd_hr: result.currentRatePerHour,
      gpu_count: result.gpuCount,
      monthly_spend_usd: result.currentMonthly,
      workload_class: data.workload,
      reliable_floor_usd_hr: result.floorRatePerHour,
      overpay_pct: result.savingsPct,
      recommended_provider: alternative,
      recommended_rate_usd_hr: result.floorRatePerHour,
    });
    if (result.savings) logEvent("overpay_shown", "bill");
    // Log once per extraction, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId]);

  const alternativeLabel = result
    ? [getMeta(result.recommendation.provider).short, result.recommendation.region, result.rateCardAsOf && `rate card ${result.rateCardAsOf}`].filter(Boolean).join(" · ")
    : "";
  const nextStep = !data || data.family === "other" || !result || result.sizingSuspect ? "Confirm your GPU usage first"
    : result.savings ? "Benchmark the lower-cost option" : "Use your current rate as the baseline";
  const gpuLabel = data ? `${data.gpuCount} × ${data.family === "other" ? "GPU (model unconfirmed)" : data.family}` : "";

  return (
    <div>
      <div className={styles.billStatus}>
        <p>
          <strong>{bill.fileName}</strong>
          <span role="status">
            {bill.status === "reading" && "Reading your bill…"}
            {bill.status === "error" && bill.error}
            {data && <>GPU charges found: {data.provider} · {gpuLabel} · {fmtMoney(data.monthlySpend)}/mo
              {data.confidence !== "high" && " (best guess — check the numbers below)"}</>}
          </span>
        </p>
        <button type="button" className={styles.textAction} onClick={onClear}>{bill.status === "reading" ? "Cancel" : "Clear bill"}</button>
      </div>

      {data && <section className={styles.auditSummary} aria-label="Audit result">
        <InquiryFields
          offering="Cloud"
          recommendation={`Cloud bill review: ${nextStep}`}
          choices={[
            `${data.provider} · ${gpuLabel} · ${data.hoursPerMonth} h/mo`,
            result?.currentRatePerHour != null && `Current ${fmtP(result.currentRatePerHour)}/hr`,
            result && `Alternative ${fmtP(result.floorRatePerHour)}/hr (${alternativeLabel}, ${result.recommendation.pricing_type})`,
          ].filter(Boolean).join(" · ")}
          estimate={data.monthlySpend > 0 ? `${fmtMoney(data.monthlySpend)} billed GPU compute per month` : undefined}
        />
        <div className={styles.plannerRecommendation}>
          <div>
            <p className={styles.plannerKicker}>Recommended next step</p>
            <h3>{nextStep}</h3>
            <p>{gpuLabel} · {data.hoursPerMonth} hours/month{result ? ` · ${result.workloadLabel}` : ""}</p>
          </div>
          {data.monthlySpend > 0 && <div className={styles.plannerPrice}>
            <strong>{fmtMoney(data.monthlySpend)}</strong><small>Billed GPU compute per month</small>
          </div>}
        </div>
        <div className={styles.auditBreakdown}>
          {data.family === "other" ? <p>Confirm the GPU model before comparing rates with other providers.</p>
            : !result ? <p>Current comparison rates for {data.family} are unavailable.</p>
              : <>
                <table className={styles.plannerTable} aria-label="GPU bill comparison">
                  <tbody>
                    <tr><th scope="row">Effective rate from bill</th><td>{result.currentRatePerHour == null ? "Unavailable" : `${fmtP(result.currentRatePerHour)}/hr`}</td></tr>
                    <tr><th scope="row">Lowest reliable {result.isCommittedRate ? "committed" : "on-demand"} rate<small>{alternativeLabel}</small></th><td>{fmtP(result.floorRatePerHour)}/hr</td></tr>
                    <tr><th scope="row">Same GPU-hours at that rate</th><td>{fmtMoney(result.recommendedMonthly)}/mo</td></tr>
                  </tbody>
                </table>
                {result.sizingSuspect && <p>Confirm the GPU count and hours before using these estimates.</p>}
                {!result.sizingSuspect && result.savings != null && <p>Estimated difference at the same GPU-hours is <strong>{fmtMoney(result.savings)}/mo</strong> before fees.</p>}
                <p className={styles.note}>
                  {result.isCommittedRate ? "No reliable on-demand listing was found, so this is a 1- or 3-year committed rate. " : ""}
                  Rates are per GPU-hour from today’s scrape. Check GPU variant, capacity and pricing terms before switching.
                </p>
              </>}
        </div>
      </section>}
      {data && inquiry}
    </div>
  );
}
