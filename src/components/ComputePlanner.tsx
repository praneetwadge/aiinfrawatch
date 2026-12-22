"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Cloud, FileUp, Workflow } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { parseStackText } from "@/lib/audit/compute";
import { useBillExtraction } from "@/lib/audit/use-bill-extraction";
import { BILL_ACCEPT } from "@/lib/bill-limits";
import type { GpuListing } from "@/lib/market-helpers";
import { MODEL_API_RATES, NETWORK_STORAGE_RATE, PUBLISHED_RATES_CHECKED, type PlannerGpuRate } from "@/lib/planner-rates";
import { studioInquiryFormId, type InquiryOffering } from "@/lib/studio-inquiry";
import BillAudit from "./BillAudit";
import InquiryFields, { InquiryPanelActive } from "./InquiryFields";
import styles from "@/app/studio.module.css";

export const workstationBudgets = {
  Essential: { low: 3500, label: "$3,500–$5,500" },
  Performance: { low: 7000, label: "$7,000–$12,000" },
  Studio: { low: null, label: "Custom quote" },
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

type Service = keyof typeof serviceNames;
type Tier = keyof typeof workstationBudgets;

const inquiryService: Record<Service, InquiryOffering> = {
  workstation: "Workstations",
  cloud: "Cloud",
  tools: "AI Tools & Agents",
};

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

// ── Text routing ─────────────────────────────────────────────────────────────

type WrittenRecommendation = { task?: BuildTask; service?: Service; upload?: boolean; title: string; detail: string };

// Checked in priority order: the first task that matches wins.
const taskPatterns: [BuildTask, RegExp][] = [
  ["training", /\b(?:fine[- ]?tun(?:e|ing)|training runs?|train (?:a|my|our) (?:own )?model|lora)\b/i],
  ["renders", /\b(?:render(?:s|ing)?|blender|3d|generate images|image generation|stable diffusion|sdxl|comfy ?ui|flux|video (?:render|edit)(?:s|ing)?)\b/i],
  ["model", /\b(?:open[- ]weights?|llms?|llama|mistral|qwen|deepseek|gpt-oss|local model|self[- ]host(?:ed|ing)?)\b/i],
  ["agent", /\b(?:automat(?:e|ion)|workflows?|weekly updates?|reports?|agents?)\b/i],
  ["documents", /\b(?:documents?|files?|knowledge base|pdfs?|contracts?|wiki)\b/i],
];
const onsitePattern = /\b(?:on[- ]?site|on[- ]prem(?:ises)?|offline|air[- ]gapped|locally|our own hardware|(?:data )?(?:must|has to|needs to) stay (?:local|in[- ]house))\b/i;
const spendPattern = /\b(?:bill|invoice|spend(?:ing)?|paying|per month|a month|\/mo)\b/i;

export function recommendFromDescription(description: string): WrittenRecommendation {
  const stack = parseStackText(description);
  if (stack.family || (stack.situation && spendPattern.test(description))) {
    return {
      service: "cloud", upload: true, title: "Review what you pay now",
      detail: "Upload a recent bill to compare your GPU rate with today’s market. If you don’t have one handy, send your description and we’ll review it with you.",
    };
  }
  const task = taskPatterns.find(([, pattern]) => pattern.test(description))?.[0];
  if (!task) return { title: "Choose a starting point", detail: "Select the closest task for an estimate, or send your description for help with the recommendation." };
  if (onsitePattern.test(description)) {
    return { task, service: "workstation", title: "On-site workstation", detail: "Start with a local setup. Check the model or job against a representative sample before choosing hardware." };
  }
  if (task === "documents" || task === "agent") {
    return /\b(?:our (?:app|software|product)|model api|api integration)\b/i.test(description)
      ? { task, service: "cloud", title: "Hosted model API", detail: "Trial an API inside the application using representative tasks. Use the task estimate to compare model usage costs." }
      : {
        task, service: "tools", title: task === "documents" ? "Document assistant" : "Workflow setup",
        detail: task === "documents" ? "Test search and source links with a small set of approved files." : "Start with one repeatable task in your existing apps and include a review step for its output.",
      };
  }
  return { task, title: "Size the job first", detail: "Use the task settings to check whether a workstation or cloud capacity fits the amount of work and turnaround you need." };
}

// ── Formatting and shared pieces ─────────────────────────────────────────────

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function formatCost(value: number) {
  if (value > 0 && value < 0.01) return "<$0.01";
  return value >= 10 ? wholeDollars.format(value) : money.format(value);
}

type PriceRow = { name: string; detail?: ReactNode; value: ReactNode; unit?: string };
type PriceGroup = { heading: string; rows: PriceRow[] };

function PricingTable({ title, groups }: { title: string; groups: PriceGroup[] }) {
  return (
    <table className={styles.plannerTable} aria-label={title}>
      <thead className={styles.plannerSrOnly}><tr><th scope="col">Option</th><th scope="col">Price or specification</th></tr></thead>
      {groups.filter(group => group.rows.length).map(({ heading, rows }) => (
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

function gpuRow(gpu: PlannerGpuRate, value?: string, unit = "per instance-hour"): PriceRow {
  return {
    name: gpu.name,
    detail: <>{gpu.provider} · {gpu.gpuCount} GPU{gpu.gpuCount === 1 ? "" : "s"}/instance · {gpu.memory} GB per GPU{gpu.rateCardAsOf && ` · rate card ${gpu.rateCardAsOf}`}</>,
    value: value ?? money.format(gpu.instanceRate), unit,
  };
}

const cheapest = (rates: PlannerGpuRate[]) => [...rates].sort((a, b) => a.instanceRate - b.instanceRate)[0];

function MarketLink() {
  return <Link className={styles.plannerResultLink} href="/market-data" target="_blank" rel="noopener noreferrer">View all GPU prices ↗</Link>;
}

function WorkstationVisual({ tier }: { tier: Tier }) {
  return <Image className={styles.plannerImage} src={workstationImages[tier].src} alt={workstationImages[tier].alt} width={1200} height={800} sizes="(min-width: 760px) 620px, 95vw" />;
}

// Small illustration for each planner task, shown beside the task picker.
const taskThumbs: Record<BuildTask, string> = {
  documents: "/use-documents.jpg",
  agent: "/studio-workflow.jpg",
  model: "/use-model.jpg",
  renders: "/use-renders.jpg",
  training: "/use-training.jpg",
};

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

// The planner keeps one status region; each visible recommendation reports into it.
const Announce = createContext<(text: string) => void>(() => {});

function Recommendation({ service, title, children, value, unit, budget, visual, choices }: {
  service: Service; title: string; children: ReactNode; value?: string; unit?: string;
  /** The value is an upfront hardware budget rather than a running estimate. */
  budget?: boolean;
  visual: ReactNode; choices: string;
}) {
  const active = useContext(InquiryPanelActive);
  const announce = useContext(Announce);
  const summary = [serviceNames[service], title, value && [value, unit].filter(Boolean).join(" ")].filter(Boolean).join(": ");
  useEffect(() => {
    if (active) announce(summary);
  }, [active, announce, summary]);

  const priced = value && [value, unit].filter(Boolean).join(" ");
  return (
    <>
      <InquiryFields offering={inquiryService[service]} recommendation={title} choices={choices}
        budget={budget ? priced || undefined : undefined} estimate={budget ? undefined : priced || undefined} />
      <div className={styles.plannerRecommendation}>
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

// ── Default view: reference prices ───────────────────────────────────────────

function DefaultPrices({ gpuRates }: { gpuRates: PlannerGpuRate[] }) {
  return (
    <div className={`${styles.plannerOutput} ${styles.plannerBody} ${styles.plannerReference}`}>
      <div className={styles.plannerHeading}><h3>Cloud pricing reference</h3><p>Lowest published on-demand rates</p></div>
      <PricingTable title="Published model API and cloud infrastructure rates" groups={[
        { heading: "Model APIs", rows: MODEL_API_RATES.map(model => ({
          name: model.name,
          detail: <><a href={model.source}>{model.provider}</a>{model.openWeights && " · Open-weight model"}</>,
          value: `${money.format(model.input)} in · ${money.format(model.output)} out`,
          unit: "per 1M tokens",
        })) },
        { heading: "Cloud GPUs", rows: gpuRates.map(gpu => gpuRow(gpu)) },
        { heading: "Storage", rows: [{
          name: "Network storage", detail: <a href={NETWORK_STORAGE_RATE.source}>{NETWORK_STORAGE_RATE.provider} · {NETWORK_STORAGE_RATE.detail}</a>,
          value: money.format(NETWORK_STORAGE_RATE.perGbMonth), unit: "per GB per month",
        }] },
      ]} />
      {!gpuRates.length && <p className={styles.note}>Live GPU rates are unavailable right now.</p>}
      <p className={styles.note}>GPU rates are the lowest reliable on-demand listing in today’s scrape, from live provider APIs where available. API and storage rates checked {PUBLISHED_RATES_CHECKED}. Select a task for a planning estimate.</p>
      <MarketLink />
    </div>
  );
}

// ── Documents and workflows ─────────────────────────────────────────────────

const requestRanges = [[100, 500], [1000, 2000], [5000, 10000]];
const teamSizes = { small: "1–5 people", team: "6–20 people", large: "More than 20 people" };

function HostedWorkload({ agent, startWith, questions }: { agent: boolean; startWith?: Service; questions: ReactNode }) {
  const [route, setRoute] = useState<"tools" | "api" | "local">(startWith === "cloud" ? "api" : startWith === "workstation" ? "local" : "tools");
  const [traffic, setTraffic] = useState(1);
  const [team, setTeam] = useState<keyof typeof teamSizes>("small");
  const [openOnly, setOpenOnly] = useState(false);
  const input = agent ? 15000 : 2000;
  const output = agent ? 1500 : 500;
  const teamSize = teamSizes[team];
  const taskRange = requestRanges[traffic].map(count => count.toLocaleString("en-US")).join("–");
  function estimate(model: typeof MODEL_API_RATES[number]) {
    const perTask = (input * model.input + output * model.output) / 1_000_000;
    return requestRanges[traffic].map(count => formatCost(count * perTask)).join("–");
  }
  const options = openOnly ? MODEL_API_RATES.filter(model => model.openWeights) : MODEL_API_RATES;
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
          {requestRanges.map(([low, high], index) => <option key={low} value={index}>{low.toLocaleString("en-US")}–{high.toLocaleString("en-US")}</option>)}
        </select>
      </label> : <label className={styles.plannerField}>How many people will use it?
        <select value={team} onChange={event => setTeam(event.target.value as typeof team)}>
          {Object.entries(teamSizes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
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
            <p className={styles.note}>Example tasks use {input.toLocaleString("en-US")} input and {output.toLocaleString("en-US")} output tokens across all calls. API costs use standard rates checked {PUBLISHED_RATES_CHECKED}. Tool calls, storage, caching and batch discounts can change the bill.</p>
            <label className={styles.modelFilter}><input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} /> Open-weight models only</label>
          </details>
        </div>
      </>}
      {questions}
    </div>
  </>;
}

// ── Renders and fine-tuning ─────────────────────────────────────────────────

function BatchWorkload({ training, gpuRates, questions }: { training: boolean; gpuRates: PlannerGpuRate[]; questions: ReactNode }) {
  const [load, setLoad] = useState<"occasional" | "routine" | "burst">(training ? "occasional" : "routine");
  const [deadline, setDeadline] = useState<"session" | "overnight" | "flexible">("overnight");
  const [gpuName, setGpuName] = useState(gpuRates[0]?.name ?? "");
  const [count, setCount] = useState("");
  const [minutes, setMinutes] = useState("");
  const local = load === "routine" && deadline !== "session";
  const unit = training ? "training run" : "frame or image";
  const countLabel = training ? "Training runs per month" : "Frames or images per month";
  const loads = training
    ? { occasional: "A few experiments", routine: "Repeated small runs", burst: "Large or varying runs" }
    : { occasional: "A few frames occasionally", routine: "10–50 frames most nights", burst: "Hundreds of frames or big bursts" };
  const deadlines = { session: "Finish during the session", overnight: "By the next morning", flexible: "Flexible" };
  const gpu = gpuRates.find(option => option.name === gpuName) ?? gpuRates[0];

  const jobs = Number(count);
  const totalHours = jobs * Number(minutes) / 60;
  const monthly = gpu && Number.isSafeInteger(jobs) && jobs > 0 && Number.isFinite(totalHours) && totalHours > 0 ? totalHours * gpu.instanceRate : null;
  const estimate = monthly != null ? formatCost(monthly) : null;
  const measuredRow = gpu && estimate ? gpuRow(gpu, estimate, "estimated compute per month") : null;
  const rentalRows = gpuRates.filter(option => option.memory >= 24).map(option => option === gpu && measuredRow ? measuredRow : gpuRow(option));
  const performanceLow = workstationBudgets.Performance.low;
  const breakEvenMonths = monthly ? Math.ceil(performanceLow / monthly) : null;
  const rentInstead = gpu ?? cheapest(gpuRates.filter(option => option.memory >= 24));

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
      {gpuRates.length > 0 && <details className={styles.textAudit}>
        <summary>{local ? "Compare with renting cloud GPUs" : "Add a measured runtime"}</summary>
        <div className={styles.plannerExtra}>
          <label className={styles.plannerField}>GPU used in your test
            <select value={gpu?.name} onChange={event => { setGpuName(event.target.value); setMinutes(""); }}>
              {gpuRates.map(option => <option key={option.name} value={option.name}>{option.name}{option.gpuCount > 1 ? ` (${option.gpuCount} GPUs/instance)` : ""}</option>)}
            </select>
          </label>
          <label className={styles.plannerField}>{countLabel}
            <input type="number" min="1" step="1" inputMode="numeric" value={count} onChange={event => setCount(event.target.value)} />
          </label>
          <label className={styles.plannerField}>Minutes per {unit}
            <input type="number" min="0" step="any" inputMode="decimal" value={minutes} onChange={event => setMinutes(event.target.value)} />
          </label>
        </div>
        <p className={styles.note}>Use a measured runtime from the same GPU and job settings. The estimate covers one full instance. Storage and transfers are separate.</p>
      </details>}
    </div>
    <div className={styles.plannerOutput}>
      <Recommendation service={local ? "workstation" : "cloud"} title={local ? "Performance workstation" : "On-demand GPU rental"}
        choices={[`${loads[load]} · Deadline: ${deadlines[deadline]}`, estimate && gpu && `${count} ${training ? "runs" : "frames"}/month at ${minutes} min each on ${gpu.name}`].filter(Boolean).join(" · ")}
        value={local ? workstationBudgets.Performance.label : estimate ?? (gpu ? `${money.format(gpu.instanceRate)}/hr` : "Quote")}
        unit={local ? "Upfront budget" : estimate ? "Estimated compute per month" : gpu ? `${gpu.name} instance` : "After sizing"}
        budget={local}
        visual={local ? <WorkstationVisual tier="Performance" /> :
          <FlowVisual type="cloud" steps={[training ? "Training run" : "Render queue", gpu?.name ?? "Cloud GPU", "Results"]} />}>
        {local
          ? training
            ? "Repeated small runs could fit a workstation. Test the chosen model, training method and batch size before sizing it."
            : "A regular overnight queue is a good candidate for local hardware. Test your heaviest scene to confirm memory and finish time."
          : deadline === "session"
            ? "Time one representative job before booking capacity so you can check whether it meets your deadline."
            : "Rent capacity for a representative job and release it when processing ends."}
      </Recommendation>
      <div className={styles.plannerBody}>
        {local ? <PricingTable title="Workstation starting specification" groups={[
          { heading: "Starting spec to test", rows: [
            { name: "Graphics", value: "NVIDIA RTX · 24 GB+ VRAM" },
            { name: "System memory", value: "64 GB RAM" },
            { name: "Project storage", value: "2 TB NVMe SSD" },
          ] },
          { heading: "Rent instead", rows: [
            ...(measuredRow ? [measuredRow] : rentInstead ? [gpuRow(rentInstead)] : []),
            ...(breakEvenMonths ? [{ name: `Rental months to reach ${wholeDollars.format(performanceLow)}`, value: `${breakEvenMonths} months`, unit: "At the monthly estimate above" }] : []),
          ] },
        ]} /> : <PricingTable title="Cloud GPU options" groups={[{ heading: "On-demand cloud GPUs", rows: rentalRows }]} />}
        {!gpuRates.length && <p className={styles.note}>Live GPU rates are unavailable right now.</p>}
        {estimate && <p className={styles.note}>Storage and transfers are additional.</p>}
        <MarketLink />
      </div>
      {questions}
    </div>
  </>;
}

// ── Open-weight models ──────────────────────────────────────────────────────

const usageLabels = { regular: "Regular use, one short session at a time", occasional: "Occasional tests", shared: "Long documents or concurrent sessions" };

function OpenModelWorkload({ startOnsite, gpuRates, questions }: { startOnsite: boolean; gpuRates: PlannerGpuRate[]; questions: ReactNode }) {
  const [onsite, setOnsite] = useState(startOnsite);
  const [usage, setUsage] = useState<keyof typeof usageLabels>("regular");
  const [parameters, setParameters] = useState(8);
  const [precision, setPrecision] = useState(4);
  const weights = parameters * precision / 8;
  const target = Math.ceil(weights + Math.max(2, weights * 0.25));
  const shared = usage === "shared";
  const tier: Tier = shared || target > 32 ? "Studio" : target > 16 ? "Performance" : "Essential";
  const fitsRoutineLocalUse = usage === "regular" && target <= 96;
  const local = fitsRoutineLocalUse || onsite;
  const suitable = gpuRates.filter(gpu => gpu.memory >= target);
  const rental = cheapest(suitable);
  const budget = workstationBudgets[tier];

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
        title={local ? `${tier} workstation` : "On-demand GPU rental"}
        choices={[`${parameters}B at ${precision}-bit`, usageLabels[usage], onsite && "On-site required"].filter(Boolean).join(" · ")}
        value={local ? budget.label : rental ? `${money.format(rental.instanceRate)}/hr` : "Quote"}
        unit={local ? (budget.low ? "Upfront budget" : undefined) : rental ? `${rental.name} instance` : "Multi-GPU sizing"}
        budget={local}
        visual={local ? <WorkstationVisual tier={tier} /> :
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
          { heading: local ? "Rent instead" : "On-demand cloud GPUs", rows: local ? (rental ? [gpuRow(rental)] : []) : suitable.map(gpu => gpuRow(gpu)) },
        ]} />
        {!suitable.length && <p className={styles.note}>{gpuRates.length ? "This starting memory estimate is above any single GPU in today’s rate table." : "Live GPU rates are unavailable right now."}</p>}
        <MarketLink />
      </div>
      {questions}
    </div>
  </>;
}

// ── Planner ─────────────────────────────────────────────────────────────────

export default function ComputePlanner({ listings, gpuRates, inquirySlotRef }: {
  listings: GpuListing[]; gpuRates: PlannerGpuRate[]; inquirySlotRef: Ref<HTMLDivElement>;
}) {
  const [workload, setWorkload] = useState<Workload>("rates");
  const [showAudit, setShowAudit] = useState(false);
  const [description, setDescription] = useState("");
  const [written, setWritten] = useState<WrittenRecommendation | null>(null);
  const [startWith, setStartWith] = useState<Service>();
  const [announcement, setAnnouncement] = useState("");
  const { bill, upload, clear } = useBillExtraction();
  const billInput = useRef<HTMLInputElement>(null);
  const uploadButton = useRef<HTMLButtonElement>(null);
  const taskSelect = useRef<HTMLSelectElement>(null);
  const writtenPanel = useRef<HTMLDivElement>(null);
  const auditPanel = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Old links to /#market pointed at the market section that now lives on its own page.
  useEffect(() => {
    function openLegacyMarketLink() {
      if (window.location.hash === "#market") router.replace("/market-data");
    }
    openLegacyMarketLink();
    window.addEventListener("hashchange", openLegacyMarketLink);
    return () => window.removeEventListener("hashchange", openLegacyMarketLink);
  }, [router]);

  useEffect(() => {
    if (written) writtenPanel.current?.focus();
  }, [written]);

  useEffect(() => {
    if (showAudit) auditPanel.current?.focus();
  }, [showAudit]);

  function pickTask(task: Workload, service?: Service) {
    setStartWith(service);
    setWritten(null);
    setShowAudit(false);
    setWorkload(task);
  }

  function chooseBill(file: File | undefined) {
    if (!file) return;
    setShowAudit(true);
    void upload(file);
  }

  function returnToPlanner() {
    clear();
    setShowAudit(false);
    uploadButton.current?.focus();
  }

  const plannedTask = written ? written.task ?? "rates" : workload;
  const refinableTask = written?.service === "workstation" && (written.task === "renders" || written.task === "training") ? undefined : written?.task;
  const questions = <div className={styles.resultInquirySlot} ref={inquirySlotRef} />;
  const guidedActive = !showAudit && !written;
  const reading = bill.status === "reading";

  return (
    <Announce.Provider value={setAnnouncement}>
      <section id="planner" className={styles.computePlanner} aria-labelledby="planner-heading">
        <p className={styles.plannerSrOnly} role="status">{announcement}</p>
        <div className={styles.plannerHeader}>
          <h2 id="planner-heading">What do you want to build?</h2>
          <input type="hidden" form={studioInquiryFormId} name="plannedWorkload" value={showAudit ? "Cloud bill review" : plannedTask === "rates" ? "" : workloadOptions[plannedTask]} />
          <div className={styles.plannerEntry}>
            <div className={styles.plannerTaskRow}>
              <label className={styles.plannerField}>Choose a task
                <select ref={taskSelect} value={guidedActive ? workload : "rates"} onChange={event => pickTask(event.target.value as Workload)}>
                  {(Object.entries(workloadOptions) as [Workload, string][]).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              {guidedActive && workload !== "rates" && <Image key={workload} className={styles.plannerTaskThumb} src={taskThumbs[workload]} width={88} height={44} alt="" aria-hidden="true" />}
            </div>
          </div>
        </div>
        <InquiryPanelActive.Provider value={guidedActive}>
          <div className={styles.plannerState} hidden={!guidedActive}>
            {workload === "rates" && <DefaultPrices gpuRates={gpuRates} />}
            {(workload === "documents" || workload === "agent") && <HostedWorkload key={`${workload}-${startWith}`} agent={workload === "agent"} startWith={startWith} questions={guidedActive ? questions : null} />}
            {(workload === "renders" || workload === "training") && <BatchWorkload key={workload} training={workload === "training"} gpuRates={gpuRates} questions={guidedActive ? questions : null} />}
            {workload === "model" && <OpenModelWorkload key={startWith} startOnsite={startWith === "workstation"} gpuRates={gpuRates} questions={guidedActive ? questions : null} />}
          </div>
        </InquiryPanelActive.Provider>
        <div className={styles.plannerProject}>
          <div className={styles.plannerOr}>OR</div>
          <label className={styles.plannerField} htmlFor="project-description">Describe your project or current setup
            <textarea id="project-description" name="description" form={studioInquiryFormId}
              rows={3} maxLength={1500} value={description} placeholder="For example, one H100 for batch jobs, or a weekly report to automate."
              onChange={event => {
                setDescription(event.target.value);
                if (written) setWritten(null);
              }} />
          </label>
          <button type="button" className={styles.action} disabled={!description.trim()} onClick={() => {
            setShowAudit(false);
            setWritten(recommendFromDescription(description.trim()));
          }}>Get a recommendation</button>
        </div>
        {written && !showAudit && <div ref={writtenPanel} className={styles.plannerOutput} tabIndex={-1} aria-label="Recommendation for your description">
          {written.service ? <Recommendation service={written.service} title={written.title} choices="From project description"
            visual={written.service === "workstation" ? <WorkstationVisual tier="Performance" /> :
              written.service === "tools" ? <FlowVisual type="tools" steps={["Source material", "AI setup", "Team review"]} /> :
                <FlowVisual type="cloud" steps={written.upload ? ["Your bill", "Market rates", "Comparison"] : ["Your software", "Model API", "Response"]} />}>
            {written.detail}
          </Recommendation> : <div className={styles.plannerRecommendation}>
            <div><p className={styles.plannerKicker}>Project description</p><h3>{written.title}</h3><p>{written.detail}</p></div>
          </div>}
          {(written.upload || refinableTask) && <div className={styles.plannerBody}>
            {written.upload ? <button type="button" className={styles.plannerUploadButton} disabled={reading} onClick={() => billInput.current?.click()}>
              <FileUp size={18} aria-hidden="true" /> Upload your bill
            </button> : refinableTask && <button type="button" className={styles.plannerResultLink} onClick={() => {
              pickTask(refinableTask, written.service);
              taskSelect.current?.focus();
            }}>Add details for an estimate ↗</button>}
          </div>}
          {questions}
        </div>}
        <div id="audit" className={styles.plannerUploadOption}>
          <div className={styles.plannerOr}>OR</div>
          <div className={styles.plannerUpload}>
            <p>Already paying for cloud?</p>
            <button ref={uploadButton} type="button" className={styles.plannerUploadButton} disabled={reading} onClick={() => billInput.current?.click()}>
              <FileUp size={18} aria-hidden="true" /> {reading ? "Reading your bill…" : "Upload your bill"}
            </button>
            <small className={styles.plannerUploadNote}>PDF up to 3 MB, or CSV</small>
            <input ref={billInput} type="file" aria-label="Upload your bill" accept={BILL_ACCEPT} hidden onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              chooseBill(file);
            }} />
          </div>
        </div>
        {showAudit && bill.status !== "idle" && <div ref={auditPanel} tabIndex={-1} className={`${styles.plannerOutput} ${styles.plannerAudit}`} aria-labelledby="audit-heading">
          <div className={styles.plannerHeading}>
            <h3 id="audit-heading">Cloud bill audit</h3>
            <button type="button" className={styles.textAction} onClick={returnToPlanner}>
              Back to {written ? "your recommendation" : workload === "rates" ? "cloud pricing" : "your estimate"}
            </button>
          </div>
          <BillAudit bill={bill} listings={listings} onClear={returnToPlanner} inquiry={questions} />
        </div>}
      </section>
    </Announce.Provider>
  );
}
