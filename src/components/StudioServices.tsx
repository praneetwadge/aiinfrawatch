"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { GpuListing } from "@/lib/market-helpers";
import { studioInquiryFormId } from "@/lib/studio-inquiry";
import ComputePlanner, { serviceNames, workstationBudgets, workstationImages } from "./ComputePlanner";
import styles from "@/app/studio.module.css";

const collections = [
  {
    name: "Essential",
    detail: "A compact workstation for one desk.",
    uses: ["Prototype with smaller local models", "Generate images and run creative plug-ins", "Develop and test GPU workflows"],
    budget: workstationBudgets.Essential,
  },
  {
    name: "Performance",
    detail: "A tower with room for sustained GPU work.",
    uses: ["Run larger models locally", "Render 3D scenes and process video", "Fine-tune smaller models or run batch jobs"],
    budget: workstationBudgets.Performance,
  },
  {
    name: "Studio",
    detail: "A configurable system for studios and labs.",
    uses: ["Work with large scenes or model pipelines", "Run simulation and robotics workloads", "Share GPU capacity across a team"],
    budget: workstationBudgets.Studio,
  },
] as const;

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
    const form = event.currentTarget;
    const fields = new FormData(form);
    const description = String(fields.get("description") ?? "").trim();
    const plannedWorkload = String(fields.get("plannedWorkload") ?? "");
    if (!description && !plannedWorkload) {
      setStatus("Choose a workload or add a project description in the planner.");
      document.getElementById("project-description")?.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    setStatus("");
    const recommendation = fields.get("recommendation");
    const estimate = fields.get("estimate");
    const context = [description && plannedWorkload, fields.get("plannerChoices"), recommendation, estimate].filter(Boolean).join(" · ");
    try {
      const response = await fetch("/api/audit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "studio-inquiry",
          email: fields.get("email"),
          workload: description || plannedWorkload,
          offering: fields.get("offering") ?? (plannedWorkload === "Cloud bill review" ? "Cloud" : undefined),
          budget: fields.get("budget") ?? undefined,
          context: context || undefined,
        }),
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
        <h2>{serviceNames.workstation}</h2>
        <p className={styles.intro}>Choose a starting point for your workload. We build with new, manufacturer-warrantied NVIDIA hardware and confirm the parts and coverage with your quote.</p>
        <div className={styles.workstationGrid}>
          {collections.map(tier => (
            <article key={tier.name} className={styles.workstationCard}>
              <Image {...workstationImages[tier.name]} width={1200} height={800} sizes="(min-width: 760px) 33vw, 95vw" />
              <div className={styles.workstationBody}>
                <h3>{tier.name}</h3>
                <p>{tier.detail}</p>
                <ul className={styles.useCases}>{tier.uses.map(use => <li key={use}>{use}</li>)}</ul>
                <p className={styles.price}>{tier.budget}</p>
              </div>
            </article>
          ))}
        </div>
        <p className={styles.imageNote}>Planning ranges in USD. Final quotes cover parts, assembly, setup and agreed support.</p>
      </div>
    </section>

    <div className={styles.servicePairSection}>
      <div className={styles.wrap}>
        <div className={styles.servicePair}>
          <section id="cloud" className={styles.cloudCard}>
            <h2>{serviceNames.cloud}</h2>
            <p>Find GPU capacity, deploy open-weight models or connect to a managed model API.</p>
            <ul className={styles.toolBrands} aria-label="Example cloud providers and infrastructure tools" role="list">
              <li><Image src="/cloud-runpod.svg" width={419} height={93} alt="Runpod" unoptimized /></li>
              <li><Image src="/cloud-kubernetes.svg" width={447} height={116} alt="Kubernetes" unoptimized /></li>
              <li>Amazon Web Services</li>
              <li>Microsoft Azure</li>
              <li>Google Cloud</li>
              <li>Lambda</li>
            </ul>
          </section>
          <section id="ai-tools" className={styles.toolsCard}>
            <h2>{serviceNames.tools}</h2>
            <p>Set up assistants and automations that work in the apps your team already uses.</p>
            <ul className={styles.toolBrands} aria-label="Examples of tools we configure" role="list">
              <li><Image src="/tool-n8n.svg" width={480} height={96} alt="n8n" unoptimized /></li>
              <li><Image src="/tool-hugging-face.png" width={1926} height={512} alt="Hugging Face" sizes="108px" /></li>
              <li>OpenAI</li>
              <li>Claude</li>
              <li>Gemini</li>
              <li>Grok</li>
              <li>Meta Llama</li>
              <li>Amazon Bedrock</li>
              <li>Amazon Q Developer</li>
              <li>Microsoft Copilot Studio</li>
              <li>Microsoft Foundry</li>
            </ul>
          </section>
        </div>
        {children}
      </div>
    </div>

    <section className={styles.planningSection} aria-label="Workload planner">
      <div className={styles.wrap}>
        <ComputePlanner listings={listings} />
      </div>
    </section>

    <section className={styles.inquiry} id="inquiry">
      <div className={styles.wrap}>
        <div>
          <h2>Discuss your project.</h2>
          <p className={styles.lead}>Leave your email and we’ll follow up on your plan.</p>
        </div>
        <div>
          {!sent && <form id={studioInquiryFormId} className={styles.form} onSubmit={submit}>
            <fieldset disabled={pending}>
              <label className={styles.field}>Email <input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
              <p className={styles.note}>Your project description and planner choices go with your inquiry.</p>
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
