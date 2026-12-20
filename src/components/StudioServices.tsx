"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { readJson } from "@/lib/client/read-json";
import type { GpuListing } from "@/lib/market-helpers";
import type { PlannerGpuRate } from "@/lib/planner-rates";
import { studioInquiryFormId } from "@/lib/studio-inquiry";
import ComputePlanner, { serviceNames, workstationBudgets, workstationImages } from "./ComputePlanner";
import styles from "@/app/studio.module.css";

const collections = [
  {
    name: "Essential",
    detail: "A compact workstation for one desk.",
    uses: ["Prototype with smaller local models", "Generate images and run creative plug-ins", "Develop and test GPU workflows"],
    budget: workstationBudgets.Essential.label,
  },
  {
    name: "Performance",
    detail: "A tower with room for sustained GPU work.",
    uses: ["Run larger models locally", "Render 3D scenes and process video", "Fine-tune smaller models or run batch jobs"],
    budget: workstationBudgets.Performance.label,
  },
  {
    name: "Studio",
    detail: "A configurable system for studios and labs.",
    uses: ["Work with large scenes or model pipelines", "Run simulation and robotics workloads", "Share GPU capacity across a team"],
    budget: workstationBudgets.Studio.label,
  },
] as const;

// GPU clouds tracked in the daily price index (see /market-data).
const neoclouds = ["CoreWeave", "Lambda", "Crusoe", "Nebius", "Vast.ai", "Voltage Park", "TensorDock", "Paperspace", "GMI Cloud"];

export default function StudioServices({ listings, gpuRates }: { listings: GpuListing[]; gpuRates: PlannerGpuRate[] }) {
  const [status, setStatus] = useState("");
  const [sent, setSent] = useState(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const [inquiryTarget, setInquiryTarget] = useState<HTMLDivElement | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? "").trim() || undefined;
    const description = text("description");
    const plannedWorkload = text("plannedWorkload");
    submitting.current = true;
    setPending(true);
    setStatus("");
    try {
      const response = await fetch("/api/audit-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "studio-inquiry",
          email: text("email"),
          workload: description ?? plannedWorkload ?? "General project inquiry",
          offering: text("offering"),
          recommendation: text("recommendation"),
          budget: text("budget"),
          context: [description && plannedWorkload, text("plannerChoices"), text("estimate")].filter(Boolean).join(" · ") || undefined,
        }),
      });
      const result = await readJson<{ success?: boolean; error?: string }>(response);
      if (!response.ok || !result?.success) {
        throw new Error(response.status === 429 ? "Too many inquiries. Please try again shortly." : result?.error || "Unable to send your inquiry. Please try again.");
      }
      setEmail("");
      setSent(true);
      setStatus("Inquiry received. We’ll reply by email to discuss your project.");
    } catch (error) {
      setStatus(error instanceof TypeError ? "Couldn’t reach the server. Check your connection and try again."
        : error instanceof Error && error.message ? error.message : "Unable to send your inquiry. Please try again.");
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  const inquiryForm = <>
    {!sent && <form id={studioInquiryFormId} className={styles.form} onSubmit={submit}>
      <fieldset disabled={pending}>
        <label className={styles.field}>Email
          <input name="email" type="email" autoComplete="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required />
        </label>
        {inquiryTarget && <p className={styles.note}>We’ll include your project description and planner choices.</p>}
        <button type="submit" className={styles.action}>{pending ? "Sending…" : "Send inquiry ↗"}</button>
      </fieldset>
    </form>}
    <p role="status">{status}</p>
    {sent && <button type="button" className={styles.textAction} onClick={() => { setSent(false); setStatus(""); }}>Start another inquiry</button>}
  </>;

  return <>
    <section id="workstations" className={styles.services}>
      <div className={styles.wrap} id="services">
        <h2>{serviceNames.workstation}</h2>
        <p className={styles.intro}>Choose a starting point for your workload. We build with new, manufacturer-warrantied NVIDIA hardware and confirm the parts and coverage with your quote.</p>
        <div className={styles.workstationGrid}>
          {collections.map(tier => (
            <article key={tier.name} className={styles.workstationCard}>
              <Image src={workstationImages[tier.name].src} alt={workstationImages[tier.name].alt} width={1200} height={800} sizes="(min-width: 760px) 33vw, 95vw" />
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
          <section id="cloud" className={`${styles.serviceCard} ${styles.cloudCard}`}>
            <Image className={styles.serviceImage} src="/cloud-rack.jpg" width={1200} height={800} sizes="(min-width: 760px) 48vw, 95vw" alt="A server rack holding a network switch, GPU servers and storage" />
            <div className={styles.serviceBody}>
            <h2>{serviceNames.cloud}</h2>
            <p>Find GPU capacity, deploy open-weight models or connect to a managed model API.</p>
            <ul className={styles.toolBrands} aria-label="Example cloud providers and infrastructure tools" role="list">
              <li><Link href="/market-data"><Image src="/cloud-runpod.svg" width={419} height={93} alt="Runpod" unoptimized /></Link></li>
              {neoclouds.map(name => <li key={name}><Link href="/market-data">{name}</Link></li>)}
              <li><Image src="/cloud-kubernetes.svg" width={447} height={116} alt="Kubernetes" unoptimized /></li>
              <li>Amazon Web Services</li>
              <li>Microsoft Azure</li>
              <li>Google Cloud</li>
            </ul>
            <Link className={styles.plannerResultLink} href="/market-data">Compare neocloud GPU prices, updated daily →</Link>
            </div>
          </section>
          <section id="ai-tools" className={`${styles.serviceCard} ${styles.toolsCard}`}>
            <Image className={styles.serviceImage} src="/studio-workflow.jpg" width={1200} height={800} sizes="(min-width: 760px) 48vw, 95vw" alt="A stack of documents feeding through a small control box to a finished page marked with a check" />
            <div className={styles.serviceBody}>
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
            </div>
          </section>
        </div>
      </div>
    </div>

    <section className={styles.planningSection} aria-label="Workload planner">
      <div className={styles.wrap}>
        <ComputePlanner listings={listings} gpuRates={gpuRates} inquirySlotRef={setInquiryTarget} />
      </div>
    </section>

    {inquiryTarget ? createPortal(
      <section id="inquiry" className={styles.resultInquiry} aria-labelledby="questions-heading">
        <h3 id="questions-heading">Questions?</h3>
        {inquiryForm}
      </section>,
      inquiryTarget,
    ) : <section className={styles.inquiry} id="inquiry">
      <div className={styles.wrap}>
        <div>
          <h2>Discuss your project.</h2>
          <p className={styles.lead}>Leave your email and we’ll follow up. If you’ve filled in the planner, those details go with your inquiry.</p>
        </div>
        <div>{inquiryForm}</div>
      </div>
    </section>}
  </>;
}
