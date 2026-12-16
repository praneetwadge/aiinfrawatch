"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import AuditTool from "./AuditTool";
import type { GpuListing } from "@/lib/market-helpers";
import { CloudWorkloadPlanner, LocalModelSizing } from "./WorkloadTools";
import styles from "@/app/studio.module.css";

const collections = [
  {
    name: "Essential", image: "/studio-essential.jpg", alt: "Compact graphite workstation",
    detail: "A compact workstation for one desk.",
    uses: ["Prototype with smaller local models", "Generate images and run creative plug-ins", "Develop and test GPU workflows"],
    budget: "$3,000+ planning budget",
    reference: "Corsair 5070 Ti desktop · $3,000",
    source: "https://www.corsair.com/us/en/p/gaming-computers/cs-9050159-na/vengeance-a7500-gaming-pc-amd-ryzen-7-9800x3d-geforce-rtx-5070-ti-32gb-ddr5-1tb-m2-ssd-win11-home-cs-9050159-na",
  },
  {
    name: "Performance", image: "/studio-workstation.jpg", alt: "Graphite tower workstation",
    detail: "A tower with room for sustained GPU work.",
    uses: ["Run larger models locally", "Render 3D scenes and process video", "Fine-tune smaller models or run batch jobs"],
    budget: "Custom quote",
    reference: "Corsair 5090 desktop · $9,500",
    source: "https://www.corsair.com/us/en/c/gaming-computers?filter-gpu=nvidia-geforce-rtx-5090",
  },
  {
    name: "Studio", image: "/studio-shared.jpg", alt: "Tall silver workstation",
    detail: "A configurable system for studios and labs.",
    uses: ["Work with large scenes or model pipelines", "Run simulation and robotics workloads", "Share GPU capacity across a team"],
    budget: "Custom quote",
    reference: "Micro Center 96 GB GPU alone · $17,000",
    source: "https://www.microcenter.com/product/0694549/nvidia-rtx-pro-6000-blackwell-workstation-edition-dual-fan-96gb-gddr7-pcie-50-graphics-card?storeid=029",
  },
];

export default function StudioServices({ listings, children }: { listings: GpuListing[]; children: ReactNode }) {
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
                <p className={styles.price}>{tier.budget}</p>
                <p className={styles.note}><a href={tier.source}>{tier.reference}</a></p>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.imageNote}>Public US retail references checked in December 2026. We quote parts, assembly, setup and agreed support for your build after confirming supplier pricing.</p>
        <LocalModelSizing />
      </div>
    </section>

    <section id="cloud" className={styles.infrastructure}>
      <div className={styles.wrap}>
        <h2>Cloud &amp; infrastructure</h2>
        <p className={styles.intro}>We help studios and technical teams choose what to run locally and what to rent. We can size a shared system, shortlist providers or plan a setup that uses both.</p>
        <div className={styles.cloudComparison}>
          <CloudWorkloadPlanner listings={listings} />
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
          <ul className={styles.useCases}>
            <li>Set up a research or writing assistant around your sources and templates.</li>
            <li>Give your team an AI assistant that can search approved project documents.</li>
            <li>Configure an agent to draft weekly updates and hand them to you for review.</li>
          </ul>
        </div>
        <figure className={styles.workflowFigure}>
          <Image src="/studio-workflow.jpg" width={1200} height={800} sizes="(min-width: 760px) 50vw, 95vw" alt="" />
          <figcaption>Tools we can configure include ChatGPT, Claude, Gemini and n8n.</figcaption>
        </figure>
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
