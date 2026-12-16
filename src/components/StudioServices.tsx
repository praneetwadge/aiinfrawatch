"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import AuditTool from "./AuditTool";
import { getMeta, type GpuListing } from "@/lib/market-helpers";
import { inquiryOfferings, type InquiryOffering } from "@/lib/studio-inquiry";
import styles from "@/app/studio.module.css";

const collections = [
  {
    name: "Essential", image: "/studio-essential.jpg", alt: "Compact graphite workstation concept",
    detail: "For local AI experiments, image generation and creative work at a single desk.",
    fit: "Compact build for lighter GPU workloads.",
    gpu: /\b5060\s*ti\b.*\b16\s*gb\b/i, exampleCost: 1800, exampleRate: 0.45, watts: 250,
  },
  {
    name: "Performance", image: "/studio-workstation.jpg", alt: "Graphite tower workstation concept",
    detail: "For larger local models, 3D rendering and GPU jobs that run for hours.",
    fit: "More GPU memory and cooling for sustained work.",
    gpu: /\b5090\b/i, exampleCost: 4500, exampleRate: 1.15, watts: 600,
  },
  {
    name: "Studio", image: "/studio-shared.jpg", alt: "Tall silver workstation concept",
    detail: "For large scenes, memory-heavy models and compute shared across a studio or lab.",
    fit: "Configured around memory, expansion and team access.",
    gpu: /\brtx\s*pro\s*6000\b/i, exampleCost: 12000, exampleRate: 2.50, watts: 750,
  },
];

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dollars = (value: number) => currency.format(value);
const hourly = (value: number) => `$${value.toFixed(2)}`;

export default function StudioServices({ listings, children }: { listings: GpuListing[]; children: ReactNode }) {
  const [collectionIndex, setCollectionIndex] = useState(0);
  const [weeklyHours, setWeeklyHours] = useState(20);
  const [offering, setOffering] = useState<InquiryOffering | "">("");
  const [context, setContext] = useState("");
  const [cloudModel, setCloudModel] = useState("");
  const [cloudWorkload, setCloudWorkload] = useState("");
  const [cloudHours, setCloudHours] = useState("160");
  const [status, setStatus] = useState("");
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const inquiryHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    function openLinkedTool() {
      const hash = window.location.hash;
      if (hash !== "#audit" && hash !== "#market") return;
      const disclosure = document.getElementById(hash.slice(1));
      if (disclosure instanceof HTMLDetailsElement) disclosure.open = true;
    }
    openLinkedTool();
    window.addEventListener("hashchange", openLinkedTool);
    return () => window.removeEventListener("hashchange", openLinkedTool);
  }, []);

  const comparable = listings.filter(row => row.gpu_count === 1 && row.pricing_type === "on-demand" &&
    row.availability === "high" && Number.isFinite(row.price_per_hour) && row.price_per_hour > 0);
  const collection = collections[collectionIndex];
  const observed = comparable.find(row => collection.gpu.test(row.gpu_model));
  const ownershipCloudRate = observed?.price_per_hour ?? collection.exampleRate;
  const localThreeYears = collection.exampleCost + collection.watts / 1000 * 0.30 * weeklyHours * 156;
  const cloudThreeYears = ownershipCloudRate * weeklyHours * 156;
  const workstationContext = `${collection.name}, ${weeklyHours} h/week. Example upfront ${dollars(collection.exampleCost)}. Three years: ${dollars(localThreeYears)} local vs. ${dollars(cloudThreeYears)} cloud (${observed ? observed.provider + " listing" : "illustrative rate"}).`;

  const models = Array.from(new Set(comparable.map(row => row.gpu_model))).sort();
  const cloudRates = new Map<string, GpuListing>();
  for (const row of comparable) {
    if (row.gpu_model !== cloudModel) continue;
    const provider = getMeta(row.provider).short;
    if (!cloudRates.has(provider)) cloudRates.set(provider, row);
    if (cloudRates.size === 2) break;
  }
  const hours = Number(cloudHours);
  const validHours = cloudHours !== "" && Number.isInteger(hours) && hours >= 1 && hours <= 744;
  const cloudContext = [
    cloudWorkload,
    validHours && Array.from(cloudRates.values()).map(row =>
      `${getMeta(row.provider).short} (${row.region}): ${dollars(row.price_per_hour * hours)}/mo at ${hourly(row.price_per_hour)}/hr`
    ).join("; "),
  ].filter(Boolean).join(". ");

  function discuss(service: InquiryOffering, detail = "") {
    if (submitting.current) return;
    setOffering(service);
    setContext(detail);
    setStatus("");
    setSent(false);
    const heading = inquiryHeading.current;
    heading?.scrollIntoView({ block: "start" });
    heading?.focus({ preventScroll: true });
    if (window.location.hash !== "#inquiry") window.history.pushState(null, "", "#inquiry");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setStatus("");
    const form = event.currentTarget;
    const fields = new FormData(form);
    try {
      const response = await fetch("/api/audit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: "studio-inquiry", offering, context, email: fields.get("email"),
          budget: fields.get("budget"), workload: fields.get("workload") }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to send your inquiry. Please try again.");
      form.reset();
      setSent(true);
      setContext("");
      setOffering("");
      setStatus("Inquiry received. We’ll reply by email to discuss your project.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to send your inquiry. Please try again.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <>
    <section id="workstations" className={styles.services}>
      <div className={styles.wrap} id="services">
        <h2>Workstations</h2>
        <p className={styles.intro}>Choose a starting point for your workload. We build with new, manufacturer-warrantied NVIDIA hardware and confirm the parts and coverage with your quote.</p>
        <div className={styles.workstationGrid}>
          {collections.map(tier => (
            <article key={tier.name} className={styles.workstationCard}>
              <Image src={tier.image} alt={tier.alt} width={1200} height={800} sizes="(min-width: 760px) 33vw, 95vw" />
              <div className={styles.workstationBody}>
                <h3>{tier.name}</h3>
                <p>{tier.detail}</p>
                <p className={styles.fit}>{tier.fit}</p>
                <button className={styles.textAction} type="button" onClick={() => discuss("Workstations", `${tier.name} workstation`)}>Discuss {tier.name} <span aria-hidden="true">↗</span></button>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.imageNote}>Workstation concepts. Final specifications are quoted for your project.</p>
        <details className={styles.disclosure}>
          <summary>Compare owning vs. renting</summary>
          <div className={styles.detailBody}>
            <div className={styles.ownershipFields}>
              <label className={styles.field}>Workstation
                <select value={collectionIndex} onChange={event => setCollectionIndex(Number(event.target.value))}>
                  {collections.map((tier, index) => <option key={tier.name} value={index}>{tier.name}</option>)}
                </select>
              </label>
              <label className={styles.field}>
                GPU use per week <output>{weeklyHours} hours</output>
                <input type="range" min="0" max="168" value={weeklyHours} onChange={event => setWeeklyHours(Number(event.target.value))} />
              </label>
            </div>
            <dl className={styles.metrics} aria-live="polite">
              <div><dt>Example upfront</dt><dd>{dollars(collection.exampleCost)}</dd></div>
              <div><dt>Own over 3 years</dt><dd>{dollars(localThreeYears)}</dd></div>
              <div><dt>Rent over 3 years</dt><dd>{dollars(cloudThreeYears)}</dd></div>
            </dl>
            <p className={styles.note}>Example hardware cost and electricity at $0.30/kWh and {collection.watts} W under load. Cloud uses {observed ? `a ${getMeta(observed.provider).short} ${observed.gpu_model} listing` : "an illustrative rate"} at {hourly(ownershipCloudRate)}/hr. Both estimates use the same GPU hours and exclude storage, taxes and maintenance. Actual throughput depends on your workload.</p>
            <button className={styles.textAction} type="button" onClick={() => discuss("Workstations", workstationContext)}>Discuss this estimate ↗</button>
          </div>
        </details>
      </div>
    </section>

    <section id="cloud" className={styles.infrastructure}>
      <div className={styles.wrap}>
        <h2>Cloud &amp; infrastructure</h2>
        <p className={styles.intro}>We help studios and technical teams choose what to run locally and what to rent. We can size a shared system, shortlist providers or plan a setup that uses both.</p>
        <details className={styles.disclosure}>
          <summary>Plan capacity <small>Estimate monthly cloud spend for a new workload.</small></summary>
          <div className={styles.detailBody}>
            {models.length > 0 ? <>
              <div className={styles.cloudFields}>
                <label className={styles.field}>Workload
                  <select value={cloudWorkload} onChange={event => setCloudWorkload(event.target.value)}>
                    <option value="">Select a workload</option>
                    {["Inference", "Training or fine-tuning", "Rendering", "Development and testing", "Other"].map(workload => <option key={workload}>{workload}</option>)}
                  </select>
                </label>
                <label className={styles.field}>GPU model
                  <select value={cloudModel} onChange={event => setCloudModel(event.target.value)}>
                    <option value="">Select a GPU</option>
                    {models.map(model => <option key={model}>{model}</option>)}
                  </select>
                </label>
                <label className={styles.field}>Billable hours per month
                  <input type="number" min={1} max={744} step={1} value={cloudHours} onChange={event => setCloudHours(event.target.value)} />
                </label>
              </div>
              {cloudRates.size > 0 && validHours && (
                <ul className={styles.rateList} aria-live="polite">
                  {Array.from(cloudRates, ([provider, row]) => (
                    <li key={provider}>
                      <div><strong>{provider}</strong><small>{row.region} · {hourly(row.price_per_hour)}/hr</small></div>
                      <div><strong>{dollars(row.price_per_hour * hours)}</strong><small>per month</small></div>
                    </li>
                  ))}
                </ul>
              )}
              <p className={styles.note}>{cloudRates.size > 0 && !validHours ? "Enter 1–744 billable hours to see a monthly estimate." : "Observed on-demand pricing for one GPU. Region and capacity vary by listing. Storage and transfer are extra."}</p>
            </> : <p>Current GPU rates are temporarily unavailable. Tell us your workload and we can help scope it.</p>}
            <button className={styles.textAction} type="button" onClick={() => discuss("Cloud", [
              cloudModel && validHours && `${cloudModel}, one GPU, ${hours} billable hours/month`,
              cloudContext,
            ].filter(Boolean).join(". "))}>Discuss capacity ↗</button>
          </div>
        </details>
        <details className={styles.disclosure} id="audit">
          <summary>Review an existing bill <small>Compare your current spend with observed rates.</small></summary>
          <div className={styles.detailBody}>
            <AuditTool listings={listings} onDiscuss={estimate => discuss("Infrastructure", estimate)} />
            <div id="audit-results-portal" className={styles.auditResults} />
          </div>
        </details>
        {children}
      </div>
    </section>

    <section className={styles.inquiry} id="inquiry">
      <div className={styles.wrap}>
        <div>
          <h2 ref={inquiryHeading} tabIndex={-1}>Discuss your project.</h2>
          <p className={styles.lead}>Tell us what you need to run. We’ll reply by email with a build recommendation, a cloud shortlist or the first savings opportunities worth checking.</p>
        </div>
        <div>
          {!sent && <form className={styles.form} onSubmit={submit}>
            <fieldset disabled={pending}>
              <label className={styles.field}>Email <input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <label className={styles.field}>What are you considering?
                <select required value={offering} onChange={event => { setOffering(event.target.value as InquiryOffering | ""); setContext(""); }}>
                  <option value="">Choose an option</option>
                  {inquiryOfferings.map(service => <option key={service} value={service}>{service === "Still deciding" ? "I’m still deciding" : service}</option>)}
                </select>
              </label>
              <label className={styles.field}>Budget (optional) <input name="budget" placeholder="e.g. $4,000 upfront or $500/month" maxLength={120} /></label>
              <label className={styles.field}>Workload or project <textarea name="workload" rows={4} maxLength={1500} required /></label>
              {context && <div className={styles.context}>
                <p>{context}</p>
                <button type="button" className={styles.textAction} onClick={() => setContext("")}>Remove attached details</button>
              </div>}
              <button type="submit" className={styles.action}>{pending ? "Sending…" : "Send inquiry ↗"}</button>
              <p className={styles.note}>We use these details to respond to your inquiry. <a href="/privacy">Privacy policy</a></p>
            </fieldset>
          </form>}
          <p role="status">{status}</p>
          {sent && <button className={styles.textAction} onClick={() => { setSent(false); setStatus(""); }}>Start another inquiry</button>}
        </div>
      </div>
    </section>
  </>;
}
