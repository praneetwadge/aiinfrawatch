# AIInfraWatch

Compute, by design. — custom AI workstations, cloud & infrastructure, and AI tool setup, built on a daily GPU price index.

**Live**: https://aiinfrawatch.vercel.app  
**Stack**: Next.js 14 · TypeScript · Supabase · Vercel Hobby

---

## What it does

| Route | Purpose |
|-------|---------|
| `/` | Storefront and planner: workstation tiers, cloud and AI-tool services, workload planner, bill audit upload, inquiry form |
| `/market-data` | GPU price index — spread chart, GPU families, provider explorer |
| `/methodology` | How prices are sourced |

-------|---------|
| `/` | Public market index — live GPU prices, provider comparison, market signals |
| `/cost-audit` | Self-serve instant audit — paste your setup, get cheapest reliable option + savings |
| `/load-balancer` | Multi-provider job routing — beta concept, demand capture |

---

## Quick start

```bash
git clone https://github.com/praneetwadge/aiinfrawatch
cd aiinfrawatch
npm install
cp .env.local.example .env.local  # add Supabase keys at minimum
npm run dev
```

**Minimum env vars**: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Bill upload also needs `ANTHROPIC_API_KEY`; cron routes need `CRON_SECRET`.

---

## Data pipeline

Scrapers run daily via Vercel cron (`0 0 * * *`). Each provider has a scraper at `src/lib/scrapers/{slug}.ts`, registered in `src/lib/scrapers/registry.ts`.

```bash
# Trigger one scraper manually
curl -H "Authorization: Bearer $CRON_SECRET" https://aiinfrawatch.vercel.app/api/scrape/runpod

# Check DB counts (Supabase SQL editor)
SELECT provider, COUNT(*) FROM gpu_listings GROUP BY provider ORDER BY count DESC;
```

Rate-card pricing (transcribed, dated in `PROVIDER_META`): `gcp, coreweave, lambda, oci, paperspace, crusoe, gmi, voltagepark`

---

## Providers tracked

Live API: RunPod, AWS, Azure, Nebius, TensorDock, IBM; Vast.ai (partial)  
Rate card: GCP, CoreWeave, Lambda, OCI, Paperspace, Crusoe, GMI, VoltagePark

FluidStack removed (see CHANGELOG / migration 005) — exited self-serve rental, enterprise-only now. Historical pricing kept in `price_history` for the market dataset.

---

## API

```bash
# All H100 listings
GET /api/gpu-prices?gpu=H100

# Specific provider
GET /api/gpu-prices?provider=runpod

# CSV
GET /api/gpu-prices?format=csv

# Agent discovery
GET /llms.txt
GET /openapi.json
```

---

## Deployment

```bash
npm i -g vercel && vercel
```

Set all env vars from `env.local.example` in the Vercel dashboard and apply `supabase/migrations/` in order. Cron runs automatically.

---

## Dev notes

See `CLAUDE.md` for architecture decisions, hard rules, and component contracts.
