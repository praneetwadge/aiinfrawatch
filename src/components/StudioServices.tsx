"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import AuditTool from "./AuditTool";
import { getMeta, type GpuListing } from "@/lib/market-helpers";
import styles from "@/app/studio.module.css";

const collections = [
  {
    name: "Essential", image: "/studio-essential.jpg", alt: "Compact graphite workstation",
    detail: "A compact workstation for one desk.",
    uses: ["Prototype with smaller local models", "Generate images and run creative plug-ins", "Develop and test GPU workflows"],
    exampleCost: 1800,
  },
  {
    name: "Performance", image: "/studio-workstation.jpg", alt: "Graphite tower workstation",
    detail: "A tower with room for sustained GPU work.",
    uses: ["Run larger models locally", "Render 3D scenes and process video", "Fine-tune smaller models or run batch jobs"],
    exampleCost: 4500,
  },
  {
    name: "Studio", image: "/studio-shared.jpg", alt: "Tall silver workstation",
    detail: "A configurable system for studios and labs.",
    uses: ["Work with large scenes or model pipelines", "Run simulation and robotics workloads", "Share GPU capacity across a team"],
    exampleCost: 12000,
  },
];

const usagePresets = [
  { label: "Occasional projects", hours: 20 },
  { label: "A few days a week", hours: 80 },
  { label: "Most workdays", hours: 160 },
  { label: "Always on", hours: 730 },
];

const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const dollars = (value: number) => currency.format(value);
const hourly = (value: number) => `$${value.toFixed(2)}`;

export default function StudioServices({ listings, children }: { listings: GpuListing[]; children: ReactNode }) {
  const [collectionIndex, setCollectionIndex] = useState(0);
  const [monthlyRent, setMonthlyRent] = useState("150");
  const [cloudModel, setCloudModel] = useState("");
  const [cloudHours, setCloudHours] = useState(80);
  const [status, setStatus] = useState("");
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function openLinkedTool() {
      const hash = window.location.hash;
      if (hash !== "#market") return;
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
  const monthlyCost = Number(monthlyRent);
  const hasMonthlyCost = monthlyRent.trim() !== "" && Number.isFinite(monthlyCost) && monthlyCost >= 0;
  const cloudThreeYears = monthlyCost * 36;

  const models = Array.from(new Set(comparable.map(row => row.gpu_model))).sort();
  const selectedModel = cloudModel || models.find(model => /\bA10G\b/i.test(model)) || models[0];
  const cloudRates = new Map<string, GpuListing>();
  for (const row of comparable) {
    if (row.gpu_model !== selectedModel) continue;
    const provider = getMeta(row.provider).short;
    if (!cloudRates.has(provider)) cloudRates.set(provider, row);
    if (cloudRates.size === 2) break;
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
        body: JSON.stringify({ source: "studio-inquiry", email: fields.get("email"), workload: fields.get("workload") }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to send your inquiry. Please try again.");
      form.reset();
      setSent(true);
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
                <ul className={styles.useCases}>{tier.uses.map(use => <li key={use}>{use}</li>)}</ul>
                <p className={styles.price}><span>Indicative from</span> <strong>{dollars(tier.exampleCost)}</strong></p>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.imageNote}>Starting prices are planning figures, subject to a confirmed supplier quote.</p>
        <section className={styles.ownership} aria-labelledby="ownership-heading">
          <div>
            <h3 id="ownership-heading">Buy or rent?</h3>
            <p>Compare a workstation with what you expect to spend renting cloud capacity each month.</p>
          </div>
          <div>
            <div className={styles.ownershipFields}>
              <label className={styles.field}>Workstation
                <select value={collectionIndex} onChange={event => setCollectionIndex(Number(event.target.value))}>
                  {collections.map((tier, index) => <option key={tier.name} value={index}>{tier.name}</option>)}
                </select>
              </label>
              <label className={styles.field}>Monthly cloud spend (USD)
                <input type="number" min="0" step="any" inputMode="decimal" value={monthlyRent} onChange={event => setMonthlyRent(event.target.value)} />
              </label>
            </div>
            <dl className={styles.ownershipTotals} aria-live="polite">
              <div><dt>Buy upfront</dt><dd>{dollars(collection.exampleCost)}</dd></div>
              <div><dt>Rent for 3 years</dt><dd>{hasMonthlyCost ? dollars(cloudThreeYears) : "—"}</dd></div>
            </dl>
            <p>At about {dollars(collection.exampleCost / 36)} a month in rent, you’d spend the purchase price over three years.</p>
            <p className={styles.note}>The rental amount starts with an example. Compare setups that can handle the same work. The purchase price excludes electricity and maintenance.</p>
          </div>
        </section>
      </div>
    </section>

    <section id="cloud" className={styles.infrastructure}>
      <div className={styles.wrap}>
        <h2>Cloud &amp; infrastructure</h2>
        <p className={styles.intro}>We help studios and technical teams choose what to run locally and what to rent. We can size a shared system, shortlist providers or plan a setup that uses both.</p>
        <div className={styles.cloudComparison}>
          <section className={styles.detailBody} aria-labelledby="gpu-prices-heading">
            <h3 id="gpu-prices-heading">Estimate cloud costs</h3>
            {models.length > 0 ? <>
              <div className={styles.cloudFields}>
                <label className={styles.field}>GPU model
                  <select value={selectedModel} onChange={event => setCloudModel(event.target.value)}>
                    {models.map(model => <option key={model}>{model}</option>)}
                  </select>
                </label>
                <label className={styles.field}>How often will it run?
                  <select value={cloudHours} onChange={event => setCloudHours(Number(event.target.value))}>
                    {usagePresets.map(({ label, hours }) => <option key={hours} value={hours}>{label}</option>)}
                  </select>
                </label>
              </div>
              <ul className={styles.rateList} aria-live="polite">
                {Array.from(cloudRates, ([provider, row]) => (
                  <li key={provider}>
                    <div><strong>{provider}</strong><small>{row.region} · {hourly(row.price_per_hour)}/hr</small></div>
                    <div><strong>{dollars(row.price_per_hour * cloudHours)}</strong><small>per month</small></div>
                  </li>
                ))}
              </ul>
              <p className={styles.note}>About {cloudHours} hours a month at observed on-demand rates for one GPU. Region and availability vary. Storage and transfer are extra.</p>
            </> : <p>Current GPU rates are temporarily unavailable.</p>}
          </section>
          <section id="audit" className={styles.detailBody} aria-labelledby="bill-heading">
            <h3 id="bill-heading">Check an existing bill</h3>
            <p>Upload a cloud bill to compare your effective GPU rate with observed prices.</p>
            <AuditTool listings={listings} studio />
            <div id="audit-results-portal" className={styles.auditResults} />
          </section>
        </div>
        {children}
      </div>
    </section>

    <section className={styles.toolSetup} id="ai-tools">
      <div className={styles.wrap}>
        <div>
          <h2>AI tools &amp; agents</h2>
          <p>Get a working setup for a job you repeat. We choose and configure off-the-shelf tools, connect them to the apps you use and show you how to run the workflow yourself.</p>
        </div>
        <ul className={styles.useCases}>
          <li>Set up a research or writing assistant around your sources and templates.</li>
          <li>Give your team an AI assistant that can search approved project documents.</li>
          <li>Configure an agent to draft weekly updates and hand them to you for review.</li>
        </ul>
      </div>
    </section>

    <section className={styles.inquiry} id="inquiry">
      <div className={styles.wrap}>
        <div>
          <h2>Discuss your project.</h2>
          <p className={styles.lead}>Tell us what you need to run or what you want to automate, and we’ll recommend a setup by email.</p>
        </div>
        <div>
          {!sent && <form className={styles.form} onSubmit={submit}>
            <fieldset disabled={pending}>
              <label className={styles.field}>Email <input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <label className={styles.field}>Tell us about your project
                <textarea name="workload" rows={4} maxLength={1500} placeholder="What are you building? Include a budget if you have one." required />
              </label>
              <button type="submit" className={styles.action}>{pending ? "Sending…" : "Send inquiry ↗"}</button>
            </fieldset>
          </form>}
          <p role="status">{status}</p>
          {sent && <button className={styles.textAction} onClick={() => { setSent(false); setStatus(""); }}>Start another inquiry</button>}
        </div>
      </div>
    </section>
  </>;
}
