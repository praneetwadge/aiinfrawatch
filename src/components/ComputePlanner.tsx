"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GpuListing } from "@/lib/market-helpers";
import AuditTool from "./AuditTool";
import styles from "@/app/studio.module.css";

export const workstationBudgets = {
  Essential: "$3,500–$5,500",
  Performance: "$7,000–$12,000",
  Studio: "Custom quote",
};

const models = [
  { name: "GPT-5.4 mini", provider: "OpenAI", input: 0.75, output: 4.50, source: "https://developers.openai.com/api/docs/models/gpt-5.4-mini" },
  { name: "Claude Sonnet 4.6", provider: "Anthropic", input: 3, output: 15, source: "https://www.anthropic.com/news/claude-sonnet-4-6" },
  { name: "gpt-oss-120b", provider: "Fireworks", input: 0.15, output: 0.60, openWeights: true, source: "https://fireworks.ai/pricing" },
];

const cloudGpus = [
  { name: "RTX 4090", memory: 24, rate: 0.89, source: "https://www.runpod.io/gpu-models/rtx-4090" },
  { name: "L40S", memory: 48, rate: 1.09, source: "https://www.runpod.io/gpu-models/l40s" },
];

const storageRate = 0.07;
const workloadOptions = {
  rates: "Choose a workload",
  documents: "Search internal documents",
  agent: "Run an assistant or agent",
  model: "Run an open-weight model",
  renders: "Render or generate images",
  training: "Fine-tune a model",
};
type Workload = keyof typeof workloadOptions;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function formatCost(value: number) {
  if (value > 0 && value < 0.01) return "<$0.01";
  return value >= 10 ? wholeDollars.format(value) : money.format(value);
}

type PriceGroup = { heading: string; rows: { name: string; detail?: ReactNode; value: ReactNode; unit?: string }[] };

function PricingTable({ title, groups }: { title: string; groups: PriceGroup[] }) {
  return (
    <table className={styles.plannerTable} aria-label={title}>
      <thead className={styles.plannerSrOnly}><tr><th scope="col">Option</th><th scope="col">Price or specification</th></tr></thead>
      {groups.map(({ heading, rows }) => (
        <tbody key={heading}>
          <tr className={styles.plannerGroup}><th scope="rowgroup" colSpan={2}>{heading}</th></tr>
          {rows.map(({ name, detail, value, unit }) => (
            <tr key={name}>
              <th scope="row">{name}{detail && <small>{detail}</small>}</th>
              <td><strong>{value}</strong>{unit && <small>{unit}</small>}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

function Recommendation({ title, children, value, unit }: { title: string; children: ReactNode; value?: string; unit?: string }) {
  return (
    <div className={styles.plannerRecommendation} aria-live="polite">
      <div>
        <p className={styles.plannerKicker}>Recommendation</p>
        <h4>{title}</h4>
        <p>{children}</p>
      </div>
      {value && <div className={styles.plannerPrice}><strong>{value}</strong>{unit && <small>{unit}</small>}</div>}
    </div>
  );
}

const gpuRateRows = cloudGpus.map(gpu => ({
  name: gpu.name,
  detail: <><a href={gpu.source}>Runpod Secure Cloud</a> · {gpu.memory} GB</>,
  value: money.format(gpu.rate),
  unit: "per GPU-hour",
}));

function DefaultPrices() {
  return (
    <div className={styles.plannerBody}>
      <div className={styles.plannerHeading}><h4>Cloud pricing</h4><p>Published on-demand rates</p></div>
      <PricingTable title="Published model API and cloud infrastructure rates" groups={[
        { heading: "Model APIs", rows: models.map(model => ({
          name: model.name,
          detail: <><a href={model.source}>{model.provider}</a>{model.openWeights && " · Open-weight model"}</>,
          value: `${money.format(model.input)} in · ${money.format(model.output)} out`,
          unit: "per 1M tokens",
        })) },
        { heading: "Cloud infrastructure", rows: [...gpuRateRows, {
          name: "Network storage", detail: <a href="https://docs.runpod.io/storage/network-volumes">Runpod · First 1 TB</a>,
          value: money.format(storageRate), unit: "per GB per month",
        }] },
      ]} />
      <p className={styles.note}>Rates checked December 2026. Select a workload for a planning estimate.</p>
    </div>
  );
}

function HostedWorkload({ agent }: { agent: boolean }) {
  const [traffic, setTraffic] = useState(1);
  const [batch, setBatch] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const input = agent ? 15000 : 2000;
  const output = agent ? 1500 : 500;
  const requestRanges = [[100, 500], [1000, 2000], [5000, 10000]];
  function estimate(model: typeof models[number]) {
    const perTask = (input * model.input + output * model.output) / 1_000_000;
    return requestRanges[traffic].map(count => formatCost(count * perTask)).join("–");
  }
  const options = openOnly ? models.filter(model => model.openWeights) : models;
  const first = options[0];
  return <>
    <div className={styles.plannerFields}>
      <label className={styles.plannerField}>Tasks per month
        <select value={traffic} onChange={event => setTraffic(Number(event.target.value))}>
          <option value={0}>100–500</option><option value={1}>1,000–2,000</option><option value={2}>5,000–10,000</option>
        </select>
      </label>
      <label className={styles.plannerField}>When do you need results?
        <select value={batch ? "batch" : "live"} onChange={event => setBatch(event.target.value === "batch")}>
          <option value="live">During a conversation</option><option value="batch">Later, in batches</option>
        </select>
      </label>
    </div>
    <Recommendation title={batch ? "Start with a hosted model in batches" : "Start with a hosted model"} value={estimate(first)} unit={`${first.name} usage per month`}>
      {batch ? "Queue the work and test a batch of real tasks before committing." : "Test speed and quality with real questions and source material before committing."}
    </Recommendation>
    <div className={styles.plannerBody}>
      <PricingTable title="Cloud estimates for this workload" groups={[
        { heading: "Model usage", rows: options.map(model => ({
          name: model.name, detail: <a href={model.source}>{model.provider}</a>, value: estimate(model), unit: "per month",
        })) },
        { heading: "If you need a dedicated cloud deployment", rows: [{
          name: "L40S GPU + 50 GB storage", detail: "One GPU, 160 provisioned hours",
          value: `About ${formatCost(cloudGpus[1].rate * 160 + storageRate * 50)}`, unit: "per month",
        }] },
      ]} />
      <details className={styles.textAudit}>
        <summary>How the estimates were made</summary>
        <p className={styles.note}>Example tasks use {input.toLocaleString("en-US")} input and {output.toLocaleString("en-US")} output tokens across all calls. API costs use standard rates. Tool calls, storage and batch discounts can change the bill. The dedicated GPU is a separate infrastructure budget. Verify model fit and speed first.</p>
        <label className={styles.modelFilter}><input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} /> Open-weight models only</label>
      </details>
    </div>
  </>;
}

function BatchWorkload({ training }: { training: boolean }) {
  const [load, setLoad] = useState(training ? "burst" : "routine");
  const [deadline, setDeadline] = useState("overnight");
  const [gpuIndex, setGpuIndex] = useState(0);
  const [count, setCount] = useState("");
  const [minutes, setMinutes] = useState("");
  const local = !training && load === "routine" && deadline !== "session";
  const unit = training ? "training run" : "frame or image";
  const gpu = cloudGpus[gpuIndex];
  const totalHours = Number(count) * Number(minutes) / 60;
  const estimate = Number.isSafeInteger(Number(count)) && Number(count) > 0 && totalHours > 0 && Number.isFinite(totalHours)
    ? formatCost(totalHours * gpu.rate) : null;

  return <>
    <div className={styles.plannerFields}>
      <label className={styles.plannerField}>Batch size and frequency
        <select value={load} onChange={event => setLoad(event.target.value)}>
          <option value="occasional">{training ? "A few experiments" : "A few frames occasionally"}</option>
          <option value="routine">{training ? "Repeated small runs" : "10–50 frames most nights"}</option>
          <option value="burst">{training ? "Large or varying runs" : "Hundreds of frames or big bursts"}</option>
        </select>
      </label>
      <label className={styles.plannerField}>Deadline
        <select value={deadline} onChange={event => setDeadline(event.target.value)}>
          <option value="session">Finish during the session</option>
          <option value="overnight">By the next morning</option>
          <option value="flexible">Flexible</option>
        </select>
      </label>
    </div>
    <Recommendation title={local ? "Start with a Performance workstation" : "Benchmark a rented cloud GPU"}
      value={local ? workstationBudgets.Performance : estimate ?? `${money.format(gpu.rate)}/hr`}
      unit={local ? "Upfront budget" : estimate ? "Estimated compute per month" : `${gpu.name} compute`}>
      {local
        ? "A regular overnight queue is a good candidate for local hardware. Test your heaviest scene to confirm GPU memory and finish time."
        : deadline === "session"
          ? "Time one representative job before booking capacity so you can check whether it meets your deadline."
          : load === "burst"
            ? "Use a short benchmark to size each burst and release the GPU when processing ends."
            : "Rent capacity for a representative job and use the measured runtime to budget the full workload."}
    </Recommendation>
    <div className={styles.plannerBody}>
      <PricingTable title={local ? "Workstation starting specification" : "Cloud GPU options"} groups={local ?
        [{ heading: "Starting spec to test", rows: [
          { name: "Graphics", value: "NVIDIA RTX · 24 GB+ VRAM" },
          { name: "System memory", value: "64 GB RAM" },
          { name: "Project storage", value: "2 TB NVMe SSD" },
        ] }] : [{ heading: "Cloud infrastructure", rows: gpuRateRows }]} />
      <details className={styles.textAudit}>
        <summary>{local ? "Estimate cloud costs for overflow" : "Estimate the cost of a measured job"}</summary>
        <div className={styles.plannerFields}>
          <label className={styles.plannerField}>GPU used in your test
            <select value={gpuIndex} onChange={event => { setGpuIndex(Number(event.target.value)); setMinutes(""); }}>
              {cloudGpus.map((option, index) => <option key={option.name} value={index}>{option.name}</option>)}
            </select>
          </label>
          <label className={styles.plannerField}>Jobs per month
            <input type="number" min="1" step="1" inputMode="numeric" value={count} onChange={event => setCount(event.target.value)} />
          </label>
          <label className={styles.plannerField}>Minutes per {unit}
            <input type="number" min="0" step="any" inputMode="decimal" value={minutes} onChange={event => setMinutes(event.target.value)} />
          </label>
        </div>
        <p className={styles.note} aria-live="polite">{estimate ? `${estimate} per month on ${gpu.name}, before storage and transfers.` : "Use the runtime on the same GPU and with the same job settings. Storage and transfers are separate."}</p>
      </details>
      {local && <a className={styles.plannerDiscuss} href="#inquiry">Discuss this build ↗</a>}
    </div>
  </>;
}

function OpenModelWorkload() {
  const [local, setLocal] = useState(true);
  const [shared, setShared] = useState(false);
  const [parameters, setParameters] = useState(8);
  const [precision, setPrecision] = useState(4);
  const weights = parameters * precision / 8;
  const target = Math.ceil(weights + Math.max(2, weights * 0.25));
  const tier = target <= 16 ? "Essential" : target <= 32 ? "Performance" : "Studio";
  const suitableGpus = cloudGpus.filter(gpu => gpu.memory >= target);

  return <>
    <div className={styles.plannerFields}>
      <label className={styles.plannerField}>Where can it run?
        <select value={local ? "local" : "cloud"} onChange={event => setLocal(event.target.value === "local")}>
          <option value="local">It must stay on-site</option><option value="cloud">Cloud is allowed</option>
        </select>
      </label>
      <label className={styles.plannerField}>Peak load
        <select value={shared ? "shared" : "single"} onChange={event => setShared(event.target.value === "shared")}>
          <option value="single">One short session at a time</option><option value="shared">Long documents or concurrent sessions</option>
        </select>
      </label>
    </div>
    <Recommendation title={local ? (shared || target > 96 ? "Size a local build with a benchmark" : `Start with the ${tier} workstation`) : "Test your model on a rented GPU"}
      value={local && !shared && target <= 96 ? workstationBudgets[tier] : undefined}
      unit={local && tier !== "Studio" ? "Upfront budget" : undefined}>
      {shared ? "Use your longest inputs and busiest traffic to verify peak memory and response time." :
        target > 96 ? "Test a lower-precision model or a multi-GPU configuration." :
          "Check the exact model and runtime with a real prompt before choosing hardware."}
    </Recommendation>
    <div className={styles.plannerBody}>
      <PricingTable title="Starting memory estimate" groups={[
        { heading: "Memory to test", rows: [
          { name: "Model weights", value: `About ${weights} GB` },
          { name: "One short session", value: `At least ${target} GB VRAM`, unit: "Screening estimate" },
        ] },
        ...(!local && suitableGpus.length ? [{ heading: "Cloud infrastructure", rows: gpuRateRows.filter(row => suitableGpus.some(gpu => gpu.name === row.name)) }] : []),
      ]} />
      {!local && !suitableGpus.length && <p className={styles.note}>This starting memory estimate is above the capacity of the GPUs shown in the rate table.</p>}
      <details className={styles.textAudit}>
        <summary>Model details · {parameters}B at {precision}-bit</summary>
        <div className={styles.plannerFields}>
          <label className={styles.plannerField}>Model size
            <select value={parameters} onChange={event => setParameters(Number(event.target.value))}>
              {[8, 14, 32, 70].map(size => <option key={size} value={size}>{size}B parameters</option>)}
            </select>
          </label>
          <label className={styles.plannerField}>Weight precision
            <select value={precision} onChange={event => setPrecision(Number(event.target.value))}>
              {[4, 8, 16].map(bits => <option key={bits} value={bits}>{bits}-bit</option>)}
            </select>
          </label>
        </div>
        <p className={styles.note}>Dense model screening adds 25% or 2 GB, whichever is larger, to the model weights. Long context, concurrency and framework overhead can require more memory.</p>
      </details>
      {local && <a className={styles.plannerDiscuss} href="#inquiry">Discuss this build ↗</a>}
    </div>
  </>;
}

export default function ComputePlanner({ listings }: { listings: GpuListing[] }) {
  const [workload, setWorkload] = useState<Workload>("rates");
  const [showAudit, setShowAudit] = useState(false);
  const billInput = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function openLinkedAudit() {
      if (location.hash === "#audit") setShowAudit(true);
    }
    openLinkedAudit();
    window.addEventListener("hashchange", openLinkedAudit);
    return () => window.removeEventListener("hashchange", openLinkedAudit);
  }, []);

  return (
    <section className={styles.computePlanner} aria-labelledby="planner-heading">
      <div className={styles.plannerHeader}>
        <h3 id="planner-heading">What do you want to run?</h3>
        <div className={styles.plannerEntry}>
          <label className={styles.plannerField}>Plan a workload
            <select value={showAudit ? "rates" : workload} onChange={event => { setWorkload(event.target.value as Workload); setShowAudit(false); }}>
              {(Object.entries(workloadOptions) as [Workload, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div id="audit" className={styles.plannerUpload}>
            <p>Already paying for cloud?</p>
            <button ref={uploadButton} type="button" className={styles.plannerUploadButton} onClick={() => billInput.current?.click()}>
              Upload a cloud bill <span aria-hidden="true">↑</span>
            </button>
            <div className={styles.plannerUploadNote}>
              <span>PDF or CSV</span>
              <button className={styles.textAction} type="button" aria-controls="planner-audit-panel" aria-expanded={showAudit} onClick={() => setShowAudit(true)}>
                Open bill audit
              </button>
            </div>
          </div>
        </div>
      </div>
      <div hidden={showAudit}>
        {workload === "rates" && <DefaultPrices />}
        {(workload === "documents" || workload === "agent") && <HostedWorkload key={workload} agent={workload === "agent"} />}
        {(workload === "renders" || workload === "training") && <BatchWorkload key={workload} training={workload === "training"} />}
        {workload === "model" && <OpenModelWorkload />}
      </div>
      <div id="planner-audit-panel" className={styles.plannerAudit} hidden={!showAudit}>
        <div className={styles.plannerHeading}>
          <h4>Cloud bill audit</h4>
          <button type="button" className={styles.textAction} onClick={() => { setShowAudit(false); uploadButton.current?.focus(); }}>
            Back to {workload === "rates" ? "cloud pricing" : "your estimate"}
          </button>
        </div>
        <AuditTool listings={listings} studio studioUploadRef={billInput} onStudioUpload={() => setShowAudit(true)} />
        <div id="audit-results-portal" />
      </div>
    </section>
  );
}
