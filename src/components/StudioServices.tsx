"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import AuditTool from "./AuditTool";
import { GpuSmallMultiples } from "./DashboardClient";
import { getMeta, type GpuListing } from "@/lib/market-helpers";
import styles from "@/app/studio.module.css";

const collections = [
  { name: "Essential", detail: "Local prototyping, creative tools and everyday inference.", gpu: /\b5060\s*ti\b.*\b16\s*gb\b/i, exampleCost: 1800, exampleRate: 0.45, watts: 250 },
  { name: "Performance", detail: "Rendering, larger local models and sustained GPU work.", gpu: /\b5090\b/i, exampleCost: 4500, exampleRate: 1.15, watts: 600 },
  { name: "Studio", detail: "Memory-intensive production work and shared studio workflows.", gpu: /\brtx\s*pro\s*6000\b/i, exampleCost: 12000, exampleRate: 2.50, watts: 750 },
];
const offerings = ["Workstations", "Cloud", "Infrastructure"] as const;
type Offering = (typeof offerings)[number];
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dollars = (value: number) => currency.format(value);

export default function StudioServices({ listings, children }: { listings: GpuListing[]; children: ReactNode }) {
  const [collectionIndex, setCollectionIndex] = useState(0);
  const [weeklyHours, setWeeklyHours] = useState(20);
  const [offering, setOffering] = useState<Offering | "">("");
  const [context, setContext] = useState("");
  const [cloudModel, setCloudModel] = useState("");
  const [status, setStatus] = useState("");
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const inquiryHeading = useRef<HTMLHeadingElement>(null);

  const comparable = listings.filter(row => row.gpu_count === 1 && row.pricing_type === "on-demand" &&
    row.availability === "high" && Number.isFinite(row.price_per_hour) && row.price_per_hour > 0);
  const collection = collections[collectionIndex];
  const observed = comparable.find(row => collection.gpu.test(row.gpu_model));
  const monthlyCloud = (observed?.price_per_hour ?? collection.exampleRate) * weeklyHours * 52 / 12;
  const localThreeYears = collection.exampleCost + collection.watts / 1000 * 0.30 * weeklyHours * 156;
  const cloudThreeYears = monthlyCloud * 36;
  const models = Array.from(new Set(comparable.map(row => row.gpu_model))).sort();
  const selectedModel = cloudModel || models.find(model => model.includes("H100")) || models[0];
  const cloudListing = comparable.find(row => row.gpu_model === selectedModel);
  const workstationContext = `${collection.name}, ${weeklyHours} h/week. Example upfront ${dollars(collection.exampleCost)}, cloud ${dollars(monthlyCloud)}/mo (${observed ? observed.provider + " observed rate" : "illustrative rate"}), three years ${dollars(localThreeYears)} local vs. ${dollars(cloudThreeYears)} cloud.`;

  function discuss(service: Offering, estimate = "") {
    setOffering(service);
    setContext(estimate);
    setStatus("");
    setSent(false);
    window.location.hash = "inquiry";
    inquiryHeading.current?.focus({ preventScroll: true });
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
    <section id="services" className={styles.services}>
      <div className={styles.wrap}>
        <h2>Ways to work with us</h2>
        <article className={styles.service} id="workstations">
          <div>
            <h3>Workstations</h3>
            <p>Purpose-built and carefully assembled with new, manufacturer-warrantied NVIDIA hardware. We confirm parts and warranty coverage with your quote. Bespoke builds are available by inquiry.</p>
          </div>
          <div className={styles.tool}>
            <h4>Plan a workstation</h4>
            <fieldset className={styles.collections}>
              <legend>Collection</legend>
              {collections.map(({ name }, index) => (
                <label key={name}><input type="radio" name="collection" checked={index === collectionIndex} onChange={() => setCollectionIndex(index)} />{name}</label>
              ))}
            </fieldset>
            <p>{collection.detail}</p>
            <label className={styles.field}>
              Use per week <output>{weeklyHours} hours</output>
              <input type="range" min="0" max="168" value={weeklyHours} onChange={event => setWeeklyHours(Number(event.target.value))} />
            </label>
            <dl className={styles.metrics}>
              <div><dt>Example upfront</dt><dd>{dollars(collection.exampleCost)}</dd></div>
              <div><dt>Cloud per month</dt><dd>{dollars(monthlyCloud)}</dd></div>
              <div><dt>Three years</dt><dd>{dollars(localThreeYears)} local<br />{dollars(cloudThreeYears)} cloud</dd></div>
            </dl>
            <p>{localThreeYears < cloudThreeYears
              ? "At this usage, owning costs less in this example."
              : localThreeYears > cloudThreeYears
                ? "At this usage, cloud costs less in this example."
                : "At this usage, the three-year estimates are equal."}</p>
            <p className={styles.note}>
              Upfront figure is a modeling assumption. Actual builds are quoted on request. Estimates assume {collection.watts} W at load, $0.30/kWh, equal local and cloud runtime, and exclude idle power, storage, taxes and maintenance.
              {" "}{observed ? `Cloud uses an observed ${observed.gpu_model} rate from ${getMeta(observed.provider).short} (${observed.region})` : "Cloud uses an illustrative hourly rate"} of ${(observed?.price_per_hour ?? collection.exampleRate).toFixed(2)}/hr. Benchmark your workload to confirm comparable throughput.
            </p>
            <button className={styles.textAction} onClick={() => discuss("Workstations", workstationContext)}>Discuss this build ↗</button>
          </div>
        </article>
        <article className={styles.service} id="cloud">
          <div>
            <h3>Cloud</h3>
            <p>Find GPU capacity for experiments, production or burst work. We compare providers and help configure an environment around your workload.</p>
          </div>
          <div className={styles.tool}>
            <h4>Compare cloud GPU rates</h4>
            {listings.length > 0 ? <GpuSmallMultiples listings={listings} /> : <p>Current GPU listings are temporarily unavailable.</p>}
            {cloudListing && <div className={styles.cloudPick}>
              <label className={styles.field}>Single-GPU on-demand example
                <select value={selectedModel} onChange={event => setCloudModel(event.target.value)}>
                  {models.map(model => <option key={model}>{model}</option>)}
                </select>
              </label>
              <p>{getMeta(cloudListing.provider).short} · {cloudListing.region} · ${cloudListing.price_per_hour.toFixed(2)}/hr observed</p>
            </div>}
            <button className={styles.textAction} onClick={() => discuss("Cloud", cloudListing
              ? `${cloudListing.gpu_model}, ${cloudListing.provider}, ${cloudListing.region}, observed single-GPU on-demand rate $${cloudListing.price_per_hour.toFixed(2)}/hr.` : "")}>Discuss cloud capacity ↗</button>
          </div>
        </article>
        <article className={styles.service} id="audit">
          <div>
            <h3>Infrastructure</h3>
            <p>Configure compute for a studio, lab or small team. Start with your current setup and find where a change in provider, hardware or utilization could reduce costs.</p>
            <button className={styles.textAction} onClick={() => discuss("Infrastructure")}>Discuss your infrastructure ↗</button>
          </div>
          <div className={styles.audit}>
            <AuditTool listings={listings} onDiscuss={estimate => discuss("Infrastructure", estimate)} />
          </div>
          <div id="audit-results-portal" className={styles.auditResults} />
        </article>
      </div>
    </section>
    {children}
    <section className={styles.inquiry} id="inquiry">
      <div className={styles.wrap}>
        <div>
          <p className={styles.eyebrow}>Project inquiries</p>
          <h2 ref={inquiryHeading} tabIndex={-1}>Discuss your project.</h2>
          <p className={styles.lead}>Tell us what you’re building and where you need help. We’ll follow up by email.</p>
        </div>
        <div>
          {!sent && <form className={styles.form} onSubmit={submit}>
            <fieldset disabled={pending}>
              <label className={styles.field}>Email <input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <label className={styles.field}>Offering
                <select required value={offering} onChange={event => { setOffering(event.target.value as Offering); setContext(""); }}>
                  <option value="">Select an offering</option>
                  {offerings.map(service => <option key={service}>{service}</option>)}
                </select>
              </label>
              <label className={styles.field}>Budget <input name="budget" placeholder="e.g. $4,000 upfront or $500/month" maxLength={120} /></label>
              <label className={styles.field}>Workload or project <textarea name="workload" rows={4} maxLength={1500} required /></label>
              {context && <div className={styles.context}>
                <p>{context}</p>
                <button type="button" className={styles.textAction} onClick={() => setContext("")}>Remove estimate</button>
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
