# AIInfraWatch — Compute, by design.

A boutique compute studio storefront (workstations, cloud & infrastructure, AI tools & agents) built on a daily GPU price index.

**Stack**: Next.js 14 App Router · TypeScript · Supabase · Vercel Hobby
**Live**: https://aiinfrawatch.vercel.app · **Repo**: github.com/praneetwadge/aiinfrawatch
**Product brief**: `AGENTS.md`

## Infrastructure

| Resource | Value |
|---|---|
| Vercel project | `prj_a308XoHSYYeakZUBpN7ZvT59YVEJ` (team `praneetwadge-6944s-projects`) |
| Supabase ref | `bipxgyarjhekjgsomajv` |
| Cron auth | `CRON_SECRET` env var in Vercel. Never commit its value. |

## Invariants

- `vercel.json` cron is `0 0 * * *` (Hobby max).
- `getLatestGpuListings` uses a 25-hour `fetched_at` window and `limit: 4000`. A missed cron empties prices; re-run `GET /api/cron` with `Authorization: Bearer $CRON_SECRET`.
- `next.config.js` keeps `ignoreBuildErrors` / `ignoreDuringBuilds`, but new code must pass `npx tsc --noEmit` and `npx next lint`.
- Market figures always come from the scraped listings. Only model-API and storage rates with no scraper live in `src/lib/planner-rates.ts`, with a checked date.
- Telemetry and logging are fire-and-forget and must never break the page.
- Raw bill files are never stored. Inquiries never include raw bill contents.

## Routes

| Route | What it is |
|---|---|
| `/` | Storefront: hero → three workstation tiers → Cloud & infrastructure / AI tools & agents → planner → inquiry |
| `/market-data` | GPU spread chart, small multiples, provider index (from `DashboardClient.tsx` named exports) |
| `/methodology` | How prices are sourced (live API vs rate card) |
| `/privacy` | Data handling |
| Redirects | `/cost-audit` → `/#audit`; `/pricing`, `/load-balancer` → `/`; `/research` → `/market-data` (`next.config.js`) |

## Key files

| Path | Purpose |
|---|---|
| `src/app/page.tsx` | Fetches listings, computes `plannerGpuRates`, passes slimmed listings to the storefront |
| `src/components/StudioServices.tsx` | Service sections and the single inquiry form (portaled next to planner results, or "Discuss your project" below) |
| `src/components/ComputePlanner.tsx` | Planner: task routes, description routing, bill upload entry, recommendations |
| `src/components/BillAudit.tsx` | Bill audit result inside the planner |
| `src/components/InquiryFields.tsx` | Hidden inquiry fields; only the visible planner panel contributes |
| `src/lib/planner-rates.ts` | Live GPU rates for the planner (live API preferred over rate cards) + published API/storage rates |
| `src/lib/audit/compute.ts` | `computeResult` (on-demand, live-first alternative; committed only as flagged fallback), `parseStackText` |
| `src/lib/audit/use-bill-extraction.ts` | Upload, size checks, extraction request, abort and error messages |
| `src/lib/bill-limits.ts` | Upload limits shared by client and server (PDF 3 MB, CSV 400k chars) |
| `src/lib/request-guard.ts` | Same-origin check, body size limit, Supabase-backed rate limit (memory fallback), hashed keys |
| `src/lib/scrapers/registry.ts` | Scraper list, time budgets, `runScraper`, cron auth |

## API

| Route | Notes |
|---|---|
| `POST /api/audit-request` | Studio inquiries only. Same-origin, 16 KB body, 5/10 min per IP and 3/10 min per email. Saves `source: "studio-inquiry"` with `offering`, `recommendation`, `budget`, `context`; falls back to the legacy row shape until migration 009 is applied |
| `POST /api/extract-bill` | Same-origin, 4.4 MB body, 6/10 min and 25/day per IP, 400/day overall. Haiku for CSV, Sonnet for PDF |
| `POST /api/event`, `/api/audit-observation` | Same-origin funnel logging |
| `GET /api/gpu-prices`, `/api/providers` | Public, CORS open |
| `GET /api/cron`, `/api/scrape/[provider]` | Require `Bearer $CRON_SECRET` when the variable is set |

## Database

`gpu_listings`, `price_history`, `providers`, `energy_prices` (seed), `latency_benchmarks` (unused), `audit_requests` (inquiries), `audit_observations`, `events`, `engagements` (historical, no writer), `rate_limit_hits` (migration 009). Migrations live in `supabase/migrations/`.

## Providers

Live API: runpod, aws, azure, nebius, tensordock, ibm, vastai (partial normalization).
Rate card (dated in `PROVIDER_META`): gcp, coreweave, lambda, oci, paperspace, crusoe, gmi, voltagepark.
Removed: fluidstack (enterprise-only).

To add a scraper: create `src/lib/scrapers/<slug>.ts` returning `ScraperResult`, add it to `SCRAPERS` in `registry.ts`, and add its `PROVIDER_META` entry.

## Known issues

- Vast.ai normalization is incomplete.
- Several rate cards are old (Lambda and GCP: 2025-06). The planner and audit prefer live prices and label rate cards.
- `audit_requests` RLS state should be checked with the audit query in the project notes.

## Environment

```
NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
ANTHROPIC_API_KEY=
CRON_SECRET=
RATE_LIMIT_SALT=        # optional; salts hashed rate-limit keys
```
