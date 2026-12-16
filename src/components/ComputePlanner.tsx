"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Cloud, FileUp, Workflow } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { GpuListing } from "@/lib/market-helpers";
import { studioInquiryFormId, type InquiryOffering } from "@/lib/studio-inquiry";
import AuditTool from "./AuditTool";
import styles from "@/app/studio.module.css";

export const workstationBudgets = {
  Essential: "$3,500–$5,500",
  Performance: "$7,000–$12,000",
  Studio: "Custom quote",
};

export const workstationImages = {
  Essential: { src: "/studio-essential.jpg", alt: "Compact graphite workstation" },
  Performance: { src: "/studio-workstation.jpg", alt: "Graphite tower workstation" },
  Studio: { src: "/studio-shared.jpg", alt: "Tall silver workstation" },
};

export const serviceNames = {
  workstation: "Workstations",
  cloud: "Cloud & infrastructure",
  tools: "AI tools & agents",
};

const inquiryService: Record<keyof typeof serviceNames, InquiryOffering> = {
  workstation: "Workstations",
  cloud: "Cloud",
  tools: "AI Tools & Agents",
};

type Tier = keyof typeof workstationBudgets;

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
  rates: "Select a task",
  documents: "Search internal documents",
  agent: "Automate a recurring workflow",
  model: "Run an open-weight model",
  renders: "Render or generate images",
  training: "Fine-tune a model",
};
type Workload = keyof typeof workloadOptions;
type BuildTask = Exclude<Workload, "rates">;
type Discuss = (label: string) => ReactNode;

type WrittenRecommendation = {
  task?: BuildTask;
  service?: keyof typeof serviceNames;
  title: string;
  detail: string;
};

const taskPatterns: Record<BuildTask, RegExp> = {
  documents: /\b(?:documents?|files?|knowledge base|pdfs?)\b/i,
  agent: /\b(?:automat(?:e|ion)|workflows?|weekly updates?|reports?|agents?)\b/i,
  model: /\b(?:open[- ]weight|llms?|llama|local model|self[- ]host(?:ed)?)\b/i,
  renders: /\b(?:render(?:s|ing)?|blender|3d|generate images|image generation)\b/i,
  training: /\b(?:fine[- ]tun(?:e|ing)|training run|train (?:a|my|our) model)\b/i,
};

function recommendFromDescription(description: string): WrittenRecommendation {
  const matches = (Object.keys(taskPatterns) as BuildTask[]).filter(task => taskPatterns[task].test(description));
  const task = matches.length === 1 ? matches[0] :
    matches.length === 2 && matches.includes("documents") && matches.includes("agent") ? "agent" : undefined;
  if (!task) return { title: "Choose a starting point", detail: "Select the closest task for an estimate, or send your description for help with the recommendation." };
  if (/\b(?:must (?:run|stay|be processed) (?:on[- ]site|locally|offline)|keep (?:the |our )?data (?:on[- ]site|local)|on[- ]premises only)\b/i.test(description)) {
    return { task, service: "workstation", title: "On-site workstation", detail: "Start with a local setup. Check the model or job against a representative sample before choosing hardware." };
  }
  if (task === "documents" || task === "agent") {
    return /\b(?:our (?:app|software)|model api|api integration)\b/i.test(description)
      ? { task, service: "cloud", title: "Hosted model API", detail: "Trial an API inside the application using representative tasks. Use the task estimate to compare model usage costs." }
      : { task, service: "tools", title: task === "documents" ? "Document assistant" : "Workflow setup",
        detail: task === "documents" ? "Test search and source links with a small set of approved files." : "Start with one repeatable task in your existing apps and include a review step for its output." };
  }
  return { task, title: "Size the job first", detail: "Use the task settings to check whether a workstation or cloud capacity fits the amount of work and turnaround you need." };
}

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

function WorkstationVisual({ tier }: { tier: Tier }) {
  return <Image className={styles.plannerImage} {...workstationImages[tier]} width={1200} height={800} sizes="(min-width: 760px) 620px, 95vw" />;
}

function FlowVisual({ type, steps }: { type: "cloud" | "tools"; steps: [string, string, string] }) {
  const Icon = type === "cloud" ? Cloud : Workflow;
  return (
    <div className={styles.plannerFlow} role="img" aria-label={steps.join(", then ")}>
      <Icon className={styles.plannerFlowIcon} size={28} aria-hidden="true" />
      <div aria-hidden="true">
        <span>{steps[0]}</span><ArrowRight size={14} />
        <span>{steps[1]}</span><ArrowRight size={14} />
        <span>{steps[2]}</span>
      </div>
    </div>
  );
}

function Recommendation({ service, title, children, value, unit, visual, choices }: {
  service: keyof typeof serviceNames; title: string; children: ReactNode; value?: string; unit?: string; visual: ReactNode; choices: string;
}) {
  return (
    <>
      <input type="hidden" form={studioInquiryFormId} name="offering" value={inquiryService[service]} />
      <input type="hidden" form={studioInquiryFormId} name="recommendation" value={title} />
      <input type="hidden" form={studioInquiryFormId} name="plannerChoices" value={choices} />
      {value && <input type="hidden" form={studioInquiryFormId} name={unit === "Upfront budget" ? "budget" : "estimate"} value={[value, unit].filter(Boolean).join(" ")} />}
      <div className={styles.plannerRecommendation} aria-live="polite">
        <div>
          <p className={styles.plannerKicker}>{serviceNames[service]}</p>
          <h3>{title}</h3>
          <p>{children}</p>
        </div>
        {value && <div className={styles.plannerPrice}><strong>{value}</strong>{unit && <small>{unit}</small>}</div>}
      </div>
      {visual}
    </>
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
    <div className={`${styles.plannerOutput} ${styles.plannerBody}`}>
      <div className={styles.plannerHeading}><h3>Cloud pricing reference</h3><p>Published on-demand rates</p></div>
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

function HostedWorkload({ agent, discuss, startWith }: { agent: boolean; discuss: Discuss; startWith?: keyof typeof serviceNames }) {
  const [route, setRoute] = useState<"tools" | "api" | "local">(startWith === "cloud" ? "api" : startWith === "workstation" ? "local" : "tools");
  const [traffic, setTraffic] = useState(1);
  const [team, setTeam] = useState("small");
  const [openOnly, setOpenOnly] = useState(false);
  const input = agent ? 15000 : 2000;
  const output = agent ? 1500 : 500;
  const requestRanges = [[100, 500], [1000, 2000], [5000, 10000]];
  const teamSizes = { small: "1–5 people", team: "6–20 people", large: "More than 20 people" };
  const teamSize = teamSizes[team as keyof typeof teamSizes];
  const taskRange = requestRanges[traffic].map(count => count.toLocaleString("en-US")).join("–");
  function estimate(model: typeof models[number]) {
    const perTask = (input * model.input + output * model.output) / 1_000_000;
    return requestRanges[traffic].map(count => formatCost(count * perTask)).join("–");
  }
  const options = openOnly ? models.filter(model => model.openWeights) : models;
  const first = options[0];
  return <>
    <div className={styles.plannerInputs}>
      <label className={styles.plannerField}>Where should it work?
        <select value={route} onChange={event => setRoute(event.target.value as typeof route)}>
          <option value="tools">In the apps our team already uses</option>
          <option value="api">Inside software we’re building</option>
          <option value="local">On-site, with local data processing</option>
        </select>
      </label>
      {route === "api" ? <label className={styles.plannerField}>{agent ? "Workflow runs per month" : "Questions per month"}
        <select value={traffic} onChange={event => setTraffic(Number(event.target.value))}>
          <option value={0}>100–500</option><option value={1}>1,000–2,000</option><option value={2}>5,000–10,000</option>
        </select>
      </label> : <label className={styles.plannerField}>How many people will use it?
        <select value={team} onChange={event => setTeam(event.target.value)}>
          <option value="small">1–5 people</option><option value="team">6–20 people</option><option value="large">More than 20 people</option>
        </select>
      </label>}
    </div>
    <div className={styles.plannerOutput}>
      {route === "tools" && <>
        <Recommendation service="tools" title={agent ? "Workflow setup" : "Document assistant"} value="Scoped quote" unit="Setup and handoff"
          choices={`Existing apps · ${teamSize}`}
          visual={<FlowVisual type="tools" steps={agent ? ["Source apps", "Draft or automate", "Team review"] : ["Project files", "Find answers", "Check sources"]} />}>
          {team === "large" ? "Pilot with one team in its existing apps before rolling out more widely." :
            agent ? "Connect the apps your team uses and add a review step before updates go out." :
              "Give your team answers from approved files, with links to the source documents."}
        </Recommendation>
        <div className={styles.plannerBody}>
          <PricingTable title="Workflow setup scope" groups={[{ heading: "What the setup covers", rows: [
            { name: "Connect", value: agent ? "Existing apps and triggers" : "Approved document library" },
            { name: "Configure", value: agent ? "Workflow and approval step" : "Search, answers and source links" },
            { name: "Hand off", value: "Test with your team and train the owner" },
          ] }]} />
          {discuss("Discuss this setup")}
        </div>
      </>}
      {route === "local" && <>
        <Recommendation service="workstation" title={agent ? "Local workflow workstation" : "Local document workstation"} choices={`On-site processing · ${teamSize}`}
          value="Custom quote" unit="After sizing" visual={<WorkstationVisual tier="Performance" />}>
          {team === "small"
            ? "Keep the workload on-site and test model speed and memory with representative inputs."
            : "Test concurrent requests on a shared local system before selecting hardware."}
        </Recommendation>
        <div className={styles.plannerBody}>
          <PricingTable title="Local workload requirements" groups={[{ heading: "What to verify", rows: [
            { name: "Data processing", value: "On-site" },
            { name: "Performance", value: team === "small" ? "Representative requests" : "Peak concurrent requests" },
            { name: "GPU memory", value: "Size with the chosen model" },
          ] }]} />
          {discuss("Discuss this build")}
        </div>
      </>}
      {route === "api" && <>
        <Recommendation service="cloud" title="Hosted model API" value={estimate(first)} unit={`${first.name} usage per month`}
          choices={`Custom software · ${taskRange} ${agent ? "workflow runs" : "questions"} per month`}
          visual={<FlowVisual type="cloud" steps={["Your software", "Model API", "Response"]} />}>
          Add model calls to your application and test response time and quality with real tasks.
        </Recommendation>
        <div className={styles.plannerBody}>
          <PricingTable title="Cloud estimates for this workload" groups={[
            { heading: "Model usage", rows: options.map(model => ({
              name: model.name, detail: <a href={model.source}>{model.provider}</a>, value: estimate(model), unit: "per month",
            })) },
          ]} />
          <details className={styles.textAudit}>
            <summary>How the estimates were made</summary>
            <p className={styles.note}>Example tasks use {input.toLocaleString("en-US")} input and {output.toLocaleString("en-US")} output tokens across all calls. API costs use standard rates. Tool calls, storage and batch discounts can change the bill.</p>
            <label className={styles.modelFilter}><input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} /> Open-weight models only</label>
          </details>
          {discuss("Discuss this plan")}
        </div>
      </>}
    </div>
  </>;
}

function BatchWorkload({ training, discuss }: { training: boolean; discuss: Discuss }) {
  const [load, setLoad] = useState<"occasional" | "routine" | "burst">(training ? "occasional" : "routine");
  const [deadline, setDeadline] = useState<"session" | "overnight" | "flexible">("overnight");
  const [gpuIndex, setGpuIndex] = useState(0);
  const [count, setCount] = useState("");
  const [minutes, setMinutes] = useState("");
  const local = load === "routine" && deadline !== "session";
  const unit = training ? "training run" : "frame or image";
  const loads = training
    ? { occasional: "A few experiments", routine: "Repeated small runs", burst: "Large or varying runs" }
    : { occasional: "A few frames occasionally", routine: "10–50 frames most nights", burst: "Hundreds of frames or big bursts" };
  const deadlines = { session: "Finish during the session", overnight: "By the next morning", flexible: "Flexible" };
  const gpu = cloudGpus[gpuIndex];
  const totalHours = Number(count) * Number(minutes) / 60;
  const estimate = Number.isSafeInteger(Number(count)) && Number(count) > 0 && totalHours > 0 && Number.isFinite(totalHours)
    ? formatCost(totalHours * gpu.rate) : null;
  const measuredRate = estimate ? {
    name: gpu.name,
    detail: <>{money.format(gpu.rate)} per GPU-hour · Measured runtime</>,
    value: estimate,
    unit: "estimated compute per month",
  } : null;
  const rentalRows = gpuRateRows.map(row => row.name === measuredRate?.name ? measuredRate : row);

  return <>
    <div className={styles.plannerInputs}>
      <label className={styles.plannerField}>Batch size and frequency
        <select value={load} onChange={event => setLoad(event.target.value as typeof load)}>
          {Object.entries(loads).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className={styles.plannerField}>Deadline
        <select value={deadline} onChange={event => setDeadline(event.target.value as typeof deadline)}>
          {Object.entries(deadlines).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <details className={styles.textAudit}>
        <summary>{local ? "Price cloud capacity for overflow" : "Add a measured runtime"}</summary>
        <div className={styles.plannerExtra}>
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
        <p className={styles.note}>Use a measured runtime from the same GPU and job settings. Storage and transfers are separate.</p>
      </details>
    </div>
    <div className={styles.plannerOutput}>
      <Recommendation service={local ? "workstation" : "cloud"} title={local ? "Performance workstation" : "On-demand GPU rental"}
        choices={[`${loads[load]} · Deadline: ${deadlines[deadline]}`, estimate && `${count} jobs/month at ${minutes} min per ${unit} on ${gpu.name}`].filter(Boolean).join(" · ")}
        value={local ? workstationBudgets.Performance : estimate ?? `${money.format(gpu.rate)}/hr`}
        unit={local ? "Upfront budget" : estimate ? "Estimated compute per month" : `${gpu.name} compute`}
        visual={local ? <WorkstationVisual tier="Performance" /> :
          <FlowVisual type="cloud" steps={[training ? "Training run" : "Render queue", gpu.name, "Results"]} />}>
        {local
          ? training
            ? "Repeated small runs could fit a workstation. Test the chosen model, training method and batch size before sizing it."
            : "A regular overnight queue is a good candidate for local hardware. Test your heaviest scene to confirm memory and finish time."
          : deadline === "session"
            ? "Time one representative job before booking capacity so you can check whether it meets your deadline."
            : "Rent capacity for a representative job and release it when processing ends."}
      </Recommendation>
      <div className={styles.plannerBody}>
        <PricingTable title={local ? "Workstation starting specification" : "Cloud GPU options"} groups={local ?
          [{ heading: "Starting spec to test", rows: [
            { name: "Graphics", value: "NVIDIA RTX · 24 GB+ VRAM" },
            { name: "System memory", value: "64 GB RAM" },
            { name: "Project storage", value: "2 TB NVMe SSD" },
          ] }, ...(measuredRate ? [{ heading: "Cloud overflow", rows: [measuredRate] }] : [])] : [{ heading: "On-demand cloud GPUs", rows: rentalRows }]} />
        {estimate && <p className={styles.note}>Storage and transfers are additional.</p>}
        {!local && <Link className={styles.plannerDiscuss} href="/market-data" target="_blank" rel="noopener noreferrer">View all GPU prices ↗</Link>}
        {discuss(local ? "Discuss this build" : "Discuss this plan")}
      </div>
    </div>
  </>;
}

function OpenModelWorkload({ discuss, startOnsite }: { discuss: Discuss; startOnsite: boolean }) {
  const [onsite, setOnsite] = useState(startOnsite);
  const [usage, setUsage] = useState<"regular" | "occasional" | "shared">("regular");
  const [parameters, setParameters] = useState(8);
  const [precision, setPrecision] = useState(4);
  const weights = parameters * precision / 8;
  const target = Math.ceil(weights + Math.max(2, weights * 0.25));
  const tier = target <= 16 ? "Essential" : target <= 32 ? "Performance" : "Studio";
  const suitableGpus = cloudGpus.filter(gpu => gpu.memory >= target);
  const shared = usage === "shared";
  const fitsRoutineLocalUse = usage === "regular" && target <= 96;
  const local = fitsRoutineLocalUse || onsite;
  const sizingTier = shared ? "Studio" : tier;
  const usageLabels = { regular: "Regular use, one short session at a time", occasional: "Occasional tests", shared: "Long documents or concurrent sessions" };

  return <>
    <div className={styles.plannerInputs}>
      <label className={styles.plannerField}>How will it be used?
        <select value={usage} onChange={event => setUsage(event.target.value as typeof usage)}>
          {Object.entries(usageLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className={styles.plannerField}>Model size
        <select value={parameters} onChange={event => setParameters(Number(event.target.value))}>
          {[8, 14, 32, 70].map(size => <option key={size} value={size}>{size}B parameters</option>)}
        </select>
      </label>
      {!fitsRoutineLocalUse && <label className={styles.modelFilter}>
        <input type="checkbox" checked={onsite} onChange={event => setOnsite(event.target.checked)} />
        It must run on-site
      </label>}
      <details className={styles.textAudit}>
        <summary>Weight precision · {precision}-bit</summary>
        <div className={styles.plannerExtra}>
          <label className={styles.plannerField}>Weight precision
            <select value={precision} onChange={event => setPrecision(Number(event.target.value))}>
              {[4, 8, 16].map(bits => <option key={bits} value={bits}>{bits}-bit</option>)}
            </select>
          </label>
        </div>
        <p className={styles.note}>Dense model screening adds 25% or 2 GB, whichever is larger, to the model weights. Long context, concurrency and framework overhead can require more memory.</p>
      </details>
    </div>
    <div className={styles.plannerOutput}>
      <Recommendation service={local ? "workstation" : "cloud"}
        title={local ? `${sizingTier} workstation` : "On-demand GPU rental"}
        choices={[`${parameters}B at ${precision}-bit`, usageLabels[usage], onsite && "On-site required"].filter(Boolean).join(" · ")}
        value={local ? workstationBudgets[sizingTier] : undefined}
        unit={local && sizingTier !== "Studio" ? "Upfront budget" : undefined}
        visual={local ? <WorkstationVisual tier={sizingTier} /> :
          <FlowVisual type="cloud" steps={["Open-weight model", "Rented GPU", "Responses"]} />}>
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
          ...(!local && suitableGpus.length ? [{ heading: "On-demand cloud GPUs", rows: gpuRateRows.filter(row => suitableGpus.some(gpu => gpu.name === row.name)) }] : []),
        ]} />
        {!local && !suitableGpus.length && <p className={styles.note}>This starting memory estimate is above the capacity of the GPUs shown in the rate table.</p>}
        {!local && <Link className={styles.plannerDiscuss} href="/market-data" target="_blank" rel="noopener noreferrer">View all GPU prices ↗</Link>}
        {discuss(local ? "Discuss this build" : "Discuss this plan")}
      </div>
    </div>
  </>;
}

export default function ComputePlanner({ listings, inquiry, onDiscuss, onCloseInquiry }: {
  listings: GpuListing[]; inquiry: ReactNode; onDiscuss: () => void; onCloseInquiry: () => void;
}) {
  const [workload, setWorkload] = useState<Workload>("rates");
  const [showAudit, setShowAudit] = useState(false);
  const [description, setDescription] = useState("");
  const [written, setWritten] = useState<WrittenRecommendation | null>(null);
  const [startWith, setStartWith] = useState<keyof typeof serviceNames>();
  const billInput = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const taskSelect = useRef<HTMLSelectElement>(null);
  const writtenPanel = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    function openLinkedPanel() {
      const { hash } = window.location;
      if (hash === "#audit") setShowAudit(true);
      if (hash === "#market") router.replace("/market-data");
    }
    openLinkedPanel();
    window.addEventListener("hashchange", openLinkedPanel);
    return () => window.removeEventListener("hashchange", openLinkedPanel);
  }, [router]);

  useEffect(() => {
    if (written) writtenPanel.current?.focus();
  }, [written]);

  function openAudit() {
    onCloseInquiry();
    setShowAudit(true);
  }

  function pickTask(task: Workload, service?: keyof typeof serviceNames) {
    onCloseInquiry();
    setStartWith(service);
    setWritten(null);
    setShowAudit(false);
    setWorkload(task);
  }

  function discussion(label: string, active: boolean) {
    return inquiry && active ? (
    <div id="planner-inquiry" className={styles.plannerInquiry}>
      <div className={styles.plannerHeading}>
        <h4>{label}</h4>
        <button type="button" className={styles.textAction} onClick={onCloseInquiry}>Close</button>
      </div>
      {inquiry}
    </div>
    ) : <button type="button" className={styles.plannerDiscuss} onClick={onDiscuss}>{label} ↗</button>;
  }

  const discuss: Discuss = label => discussion(label, !written && !showAudit);
  const plannedTask = written ? written.task ?? "rates" : workload;
  const refinableTask = written?.service === "workstation" && (written.task === "renders" || written.task === "training")
    ? undefined : written?.task;

  return (
    <section id="planner" className={styles.computePlanner} aria-labelledby="planner-heading">
      <div id="audit" className={styles.plannerHeader}>
        <h2 id="planner-heading">What do you want to build?</h2>
        <input type="hidden" form={studioInquiryFormId} name="plannedWorkload" value={showAudit ? "Cloud bill review" : plannedTask === "rates" ? "" : workloadOptions[plannedTask]} />
        <div className={styles.plannerEntry}>
          <label className={styles.plannerField}>Choose a task
            <select ref={taskSelect} value={showAudit || written ? "rates" : workload} onChange={event => pickTask(event.target.value as Workload)}>
              {(Object.entries(workloadOptions) as [Workload, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
      </div>
      <fieldset className={styles.plannerState} hidden={showAudit || !!written} disabled={showAudit || !!written} aria-label="Task choices and recommendation">
        {workload === "rates" && <DefaultPrices />}
        {(workload === "documents" || workload === "agent") && <HostedWorkload key={`${workload}-${startWith}`} agent={workload === "agent"} startWith={startWith} discuss={discuss} />}
        {(workload === "renders" || workload === "training") && <BatchWorkload key={workload} training={workload === "training"} discuss={discuss} />}
        {workload === "model" && <OpenModelWorkload key={startWith} startOnsite={startWith === "workstation"} discuss={discuss} />}
      </fieldset>
      <div className={styles.plannerProject}>
        <div className={styles.plannerOr}>OR</div>
        <label className={styles.plannerField} htmlFor="project-description">Describe your project
          <textarea id="project-description" name="description" form={studioInquiryFormId}
            rows={3} maxLength={1500} value={description} placeholder="For example, draft weekly updates from our project files."
            onChange={event => {
              setDescription(event.target.value);
              if (written) {
                setWritten(null);
                onCloseInquiry();
              }
            }} />
        </label>
        <button type="button" className={styles.action} disabled={!description.trim()} onClick={() => {
          onCloseInquiry();
          setShowAudit(false);
          setWritten(recommendFromDescription(description.trim()));
        }}>Get a recommendation</button>
      </div>
      {written && !showAudit && <div ref={writtenPanel} className={styles.plannerOutput} tabIndex={-1} aria-label="Recommendation for your description">
        {written.service ? <Recommendation service={written.service} title={written.title} choices="From project description"
          visual={written.service === "workstation" ? <WorkstationVisual tier="Performance" /> :
            written.service === "tools" ? <FlowVisual type="tools" steps={["Source material", "AI setup", "Team review"]} /> :
              <FlowVisual type="cloud" steps={["Your software", "Model API", "Response"]} />}>
          {written.detail}
        </Recommendation> : <div className={styles.plannerRecommendation} aria-live="polite">
          <div><p className={styles.plannerKicker}>Project description</p><h3>{written.title}</h3><p>{written.detail}</p></div>
        </div>}
        <div className={styles.plannerBody}>
          {refinableTask && <button type="button" className={styles.plannerDiscuss} onClick={() => {
            pickTask(refinableTask, written.service);
            taskSelect.current?.focus();
          }}>Add details for an estimate ↗</button>}
          {discussion(written.service === "workstation" ? "Discuss this build" : "Discuss this project", true)}
        </div>
      </div>}
      <div className={styles.plannerUpload}>
        <p>Already paying for cloud?</p>
        <button ref={uploadButton} type="button" className={styles.plannerUploadButton} onClick={() => billInput.current?.click()}>
          <FileUp size={18} aria-hidden="true" /> Upload a cloud bill
        </button>
        <div className={styles.plannerUploadNote}>
          <span>PDF or CSV</span>
          <button className={styles.textAction} type="button" aria-controls="planner-audit-panel" aria-expanded={showAudit} onClick={openAudit}>
            Open bill audit
          </button>
        </div>
      </div>
      <div id="planner-audit-panel" className={`${styles.plannerOutput} ${styles.plannerAudit}`} hidden={!showAudit}>
        <div className={styles.plannerHeading}>
          <h3>Cloud bill audit</h3>
          <button type="button" className={styles.textAction} onClick={() => { setShowAudit(false); uploadButton.current?.focus(); }}>
            Back to {written ? "your recommendation" : workload === "rates" ? "cloud pricing" : "your estimate"}
          </button>
        </div>
        <AuditTool listings={listings} studio studioUploadRef={billInput} onStudioUpload={openAudit} />
        <div id="audit-results-portal" />
      </div>
    </section>
  );
}
