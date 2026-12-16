"use client";

import { useState } from "react";
import { getMeta, type GpuListing } from "@/lib/market-helpers";
import styles from "@/app/studio.module.css";

const apiModels = [
  { name: "GPT‑6.2 Sol", provider: "OpenAI", openWeights: false, input: 2, output: 10, source: "https://developers.openai.com/api/docs/pricing" },
  { name: "Claude Sonnet 4.6", provider: "Anthropic", openWeights: false, input: 3, output: 15, source: "https://platform.claude.com/docs/en/about-claude/pricing" },
];
const openWeightModels = [
  { name: "gpt-oss-120b", provider: "Groq", openWeights: true, input: 0.33, output: 0.71, source: "https://console.groq.com/docs/model/openai/gpt-oss-120b" },
  { name: "DeepSeek V4.1 Flash 1214", provider: "Together AI", openWeights: true, input: 0.24, output: 0.96, source: "https://www.together.ai/models/deepseek-v4-1-flash-1214" },
];

const taskProfiles = [
  { label: "Short Q&A", input: 500, output: 150 },
  { label: "Review documents", input: 4000, output: 500 },
  { label: "Run an agent workflow", input: 15000, output: 1500 },
];
const batchJobs = [
  { label: "Render frames", unit: "frame" },
  { label: "Generate images", unit: "image" },
  { label: "Fine-tune a model", unit: "training run" },
];
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });

function formatCost(amount: number) {
  return amount > 0 && amount < 0.01 ? "<$0.01" : dollars.format(amount);
}

export function LocalModelSizing() {
  const [parameters, setParameters] = useState(8);
  const [precision, setPrecision] = useState(4);
  const [shared, setShared] = useState(false);
  const weights = parameters * precision / 8;
  // Screening allowance for one short-context session. Actual runtime usage is model-specific.
  const target = Math.ceil(weights + Math.max(2, weights * 0.25));
  const tier = target <= 16 ? "Essential" : target <= 32 ? "Performance" : "Studio";
  return (
    <section className={styles.ownership} aria-labelledby="ownership-heading">
      <div>
        <h3 id="ownership-heading">Will your model fit?</h3>
        <p>Start here if your work needs to stay local. For shared use, test response time under load as well as memory.</p>
      </div>
      <div>
        <div className={styles.sizingFields}>
          <label className={styles.field}>Model size
            <select value={parameters} onChange={event => setParameters(Number(event.target.value))}>
              {[8, 14, 32, 70].map(size => <option key={size} value={size}>{size}B parameters</option>)}
            </select>
          </label>
          <label className={styles.field}>Weight precision
            <select value={precision} onChange={event => setPrecision(Number(event.target.value))}>
              <option value={4}>4-bit (smaller)</option>
              <option value={8}>8-bit</option>
              <option value={16}>16-bit (larger)</option>
            </select>
          </label>
          <label className={styles.field}>Who will use it?
            <select value={shared ? "shared" : "single"} onChange={event => setShared(event.target.value === "shared")}>
              <option value="single">One short session at a time</option>
              <option value="shared">Long documents or multiple users</option>
            </select>
          </label>
        </div>
        <div className={styles.plannerResult} aria-live="polite">
          <strong>About {weights} GB just for model weights</strong>
          {shared ? <p>Test your longest inputs and busiest expected traffic. Use peak GPU memory and response time to size a shared machine or rented endpoint.</p> :
            target > 96 ? <p>Start by testing about {target} GB of GPU memory. Consider lower precision or a multi-GPU setup.</p> :
              <p>Start by testing with at least {target} GB of GPU memory available. Look at the {tier} tier.</p>}
        </div>
        <p className={styles.note}>Dense models only. The single-session estimate adds 25% or 2 GB, whichever is greater, for runtime headroom. Context length, caching and framework overhead vary. <a href="https://huggingface.co/docs/transformers/en/quantization/bitsandbytes">Quantization guide</a> · <a href="https://docs.vllm.ai/en/stable/benchmarking/cli/">Benchmarking guide</a></p>
      </div>
    </section>
  );
}

export function CloudWorkloadPlanner({ listings }: { listings: GpuListing[] }) {
  const [mode, setMode] = useState<"api" | "gpu">("api");
  return (
    <section className={styles.detailBody} aria-labelledby="gpu-prices-heading">
      <h3 id="gpu-prices-heading">Estimate cloud costs</h3>
      <fieldset className={styles.plannerModes}>
        <legend>What are you running?</legend>
        <label><input type="radio" name="cloud-workload" checked={mode === "api"} onChange={() => setMode("api")} /> Assistant or agent</label>
        <label><input type="radio" name="cloud-workload" checked={mode === "gpu"} onChange={() => setMode("gpu")} /> GPU batch jobs</label>
      </fieldset>
      <div hidden={mode !== "api"}><HostedApiEstimate /></div>
      <div hidden={mode !== "gpu"}><GpuJobEstimate listings={listings} /></div>
    </section>
  );
}

function HostedApiEstimate() {
  const [profileIndex, setProfileIndex] = useState(0);
  const [openOnly, setOpenOnly] = useState(false);
  const [tasks, setTasks] = useState("500");
  const [input, setInput] = useState(String(taskProfiles[0].input));
  const [output, setOutput] = useState(String(taskProfiles[0].output));
  const tasksPerMonth = Number(tasks);
  const hasUsage = tasks !== "" && Number.isSafeInteger(tasksPerMonth) && tasksPerMonth >= 0 &&
    input !== "" && Number.isSafeInteger(Number(input)) && Number(input) >= 0 &&
    output !== "" && Number.isSafeInteger(Number(output)) && Number(output) >= 0;
  return (
    <>
      <div className={styles.cloudFields}>
        <label className={styles.field}>Type of task
          <select value={profileIndex} onChange={event => {
            const index = Number(event.target.value);
            setProfileIndex(index);
            setInput(String(taskProfiles[index].input));
            setOutput(String(taskProfiles[index].output));
          }}>
            {taskProfiles.map(({ label }, index) => <option value={index} key={label}>{label}</option>)}
          </select>
        </label>
        <label className={styles.field}>Tasks per month
          <input type="number" min="0" step="1" inputMode="numeric" value={tasks} onChange={event => setTasks(event.target.value)} />
        </label>
      </div>
      <label className={styles.modelFilter}>
        <input type="checkbox" checked={openOnly} onChange={event => setOpenOnly(event.target.checked)} />
        Open-weight models only
      </label>
      <ul className={styles.rateList} aria-live="polite">
        {(openOnly ? openWeightModels : [...apiModels, ...openWeightModels]).map(model => {
          const costPerTask = (Number(input) * model.input + Number(output) * model.output) / 1_000_000;
          return (
            <li key={model.name}>
              <div>
                <strong>{model.name}</strong>
                <small><a href={model.source}>{model.provider} rates</a>{model.openWeights && " · Open weights"}</small>
                <small>{hasUsage ? formatCost(costPerTask * 1000) : "—"} per 1,000 tasks</small>
              </div>
              <div><strong>{hasUsage ? formatCost(tasksPerMonth * costPerTask) : "—"}</strong><small>per month</small></div>
            </li>
          );
        })}
      </ul>
      <details className={styles.textAudit}>
        <summary>Adjust example token counts</summary>
        <div className={styles.cloudFields}>
          <label className={styles.field}>Input tokens per task
            <input type="number" min="0" step="1" value={input} onChange={event => setInput(event.target.value)} />
          </label>
          <label className={styles.field}>Output tokens per task
            <input type="number" min="0" step="1" value={output} onChange={event => setOutput(event.target.value)} />
          </label>
        </div>
      </details>
      <p className={styles.note}>The starting volume and token counts are examples. Use tokens across all calls in a task, including model output used for reasoning where billed. The estimate uses standard short-context text rates. Tool calls, storage and caching can change the bill.</p>
      <p className={styles.note}>Provider rates checked December 2026. Hosting an open-weight model on your own rented GPU is billed as GPU time.</p>
    </>
  );
}

function GpuJobEstimate({ listings }: { listings: GpuListing[] }) {
  const [jobIndex, setJobIndex] = useState(0);
  const [model, setModel] = useState("");
  const [count, setCount] = useState("");
  const [minutes, setMinutes] = useState("");
  const { unit } = batchJobs[jobIndex];
  const comparable = listings.filter(row => row.gpu_count === 1 && row.pricing_type === "on-demand" &&
    row.availability === "high" && Number.isFinite(row.price_per_hour) && row.price_per_hour > 0);
  const models = Array.from(new Set(comparable.map(row => row.gpu_model))).sort();
  const rates = new Map<string, GpuListing>();
  for (const row of comparable) {
    if (row.gpu_model !== model) continue;
    const provider = getMeta(row.provider).short;
    if (!rates.has(provider)) rates.set(provider, row);
    if (rates.size === 2) break;
  }
  const totalHours = Number(count) * Number(minutes) / 60;
  const hasTiming = Number.isSafeInteger(Number(count)) && Number(count) > 0 && Number(minutes) > 0 && Number.isFinite(totalHours);
  return (
    <>
      <div className={styles.cloudFields}>
        <label className={styles.field}>GPU job
          <select value={jobIndex} onChange={event => { setJobIndex(Number(event.target.value)); setCount(""); setMinutes(""); }}>
            {batchJobs.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
          </select>
        </label>
        <label className={styles.field}>GPU used in your test
          <select value={model} onChange={event => { setModel(event.target.value); setMinutes(""); }}>
            <option value="">{models.length ? "Choose a GPU" : "No current single-GPU rates"}</option>
            {models.map(name => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label className={styles.field}>Number of {jobIndex === 2 ? "training runs" : `${unit}s`} per month
          <input type="number" min="1" step="1" inputMode="numeric" value={count} onChange={event => setCount(event.target.value)} />
        </label>
        <label className={styles.field}>Measured minutes per {unit}
          <input type="number" min="0" step="any" inputMode="decimal" value={minutes} onChange={event => setMinutes(event.target.value)} />
        </label>
      </div>
      {rates.size > 0 && (
        <ul className={styles.rateList} aria-live="polite">
          {Array.from(rates, ([provider, row]) => {
            const costPerJob = Number(minutes) / 60 * row.price_per_hour;
            return (
              <li key={provider}>
                <div><strong>{provider}</strong><small>{row.region} · {formatCost(row.price_per_hour)}/GPU-hr</small>{hasTiming && <small>{formatCost(costPerJob)} per {unit}</small>}</div>
                <div><strong>{hasTiming ? formatCost(totalHours * row.price_per_hour) : "—"}</strong><small>per month</small></div>
              </li>
            );
          })}
        </ul>
      )}
      <p className={styles.note}>{hasTiming ? `About ${totalHours < 1 ? "less than 1" : Math.round(totalHours)} GPU-hours a month at the measured pace. Compare runtimes on the candidate provider too. Compute only, with storage, setup time and transfers charged separately.` : "Time a typical frame, image or training run using your actual settings. Pick that GPU above and enter the measured time to estimate monthly spend. For a longer training run, use a representative subset and scale for the full dataset and number of epochs."}</p>
    </>
  );
}
