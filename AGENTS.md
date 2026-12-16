# AIInfraWatch — Codex project brief

## Context and objective
Existing Next.js 14 / React / TypeScript / Supabase app. Existing homepage has a working cloud-bill audit tool, H100 price chart, GPU comparison, provider explorer, and real market-data queries. Preserve them. The new task is a small, credible storefront for the *first three paying customers*, not a new platform or a redesign of the entire codebase.

**Brand:** "Compute, by design." — "Custom AI workstations, cloud and infrastructure."
The business is a boutique computing studio, procurement partner and economics-driven advisor, initially serving individual engineers/creators, interesting studios, and small technical businesses in Silicon Valley. It may eventually become a respected computing/design publication. **Don't build a magazine CMS now.**

## Visual direction
- Quiet luxury, editorial, architectural, photograph-led. Think a contemporary design magazine, boutique industrial design studio, restrained economic reporting.
- Compact headline, not oversized SaaS hero. Warm ivory / graphite, generous white space, purposeful serif + understated sans, sophisticated product photography.
- The top editorial imagery may eventually rotate to actual client builds/studios, but do not claim illustrative imagery depicts completed projects, clients, or partnerships. Use licensed media, local originals or appropriate placeholders.
- Human, concise copy; no enterprise buzzwords, stock handshake imagery, RGB/gaming retail aesthetic, fake scarcity, fabricated reviews, or invented client logos.
- Make it very clear in the first two sections whom we build for: engineers, artists, musicians, designers, robotics labs, independent creators, teams and businesses. Don't add a separate six-card segment grid to the MVP.

## User journey / site
1. Editorial introduction: "Compute, by design." and rotating/replaceable portfolio-style photographic treatments, short company description.
2. Exactly three visible services, in one cohesive section:
   - **Workstations** — new, warrantied NVIDIA GPU systems, purpose-built and beautifully assembled.
   - **Cloud** — source/compare appropriate cloud GPU capacity and help configure an environment.
   - **Infrastructure** — thoughtfully configured systems and economic optimization for studios, labs and small companies.
3. Place the relevant tool *within each offering*: streamlined workstation selector + ownership estimate; existing GPU price comparison on Cloud; existing bill auditor / savings analysis for Infrastructure. Avoid a separate forest of calculators.
4. Economic proof immediately following: "More compute. Less spend." Reuse existing verified GPU data, showing how this leads to recommendations and savings. Do not imply any savings guarantee.
5. One unified, working "Discuss your project / Get a quote" inquiry flow, leveraging existing Supabase lead capture and passing the selected offering, budget, workload and relevant estimates.

## Workstations and pricing
- Three collections: **Essential**, **Performance**, **Studio**. Keep higher-end bespoke builds as quote on request.
- NVIDIA new hardware only: no used or refurbished chips. Previous generations only if *new* with verified manufacturer warranty.
- Previous exploratory configs included 5060 Ti 16 GB, 5070 Ti 16 GB, 5090 32 GB, RTX PRO 6000 96 GB. These are **not confirmed supplier SKUs** and earlier retail assumptions are not guaranteed; never turn them into guaranteed prices.
- Prefer "indicative starting price, subject to confirmed supplier quote" or "quote on request" until sourcing verified. Never invent availability, benchmarks, cloud pricing or warranty policy.
- Internal price should cover acquisition, labor, setup, payment fees, handling and support/warranty reserve. Don't expose internal margin on the storefront.

## Calculator
Make ownership economics elegant and simple. After selecting a workstation, user should generally only change **hours of use per week**. Show upfront cost, estimated equivalent cloud monthly spend, three-year comparison, a concise conclusion, and the assumptions. Comparable cloud workload performance must be qualified. Cloud pricing from existing database where valid, otherwise clearly illustrative. Do not build an extensive financial model.

## Engineering / safety
- Work from branch `feature/compute-by-design` based on `main`; do not modify or deploy production without explicit approval.
- Inspect existing components, APIs, Supabase schema and styling before editing. Keep current bill auditor, market charts, methodology and lead-funnel workflows functioning.
- Reuse existing Supabase lead API if schema allows; if schema changes are needed, explain and validate them before making database mutations. Never expose service-role credentials in browser code; validate/rate-limit public quote submissions appropriately.
- Do not build checkout, accounts, cloud provisioning, catalog CMS, subscriptions, or orchestration in this phase.
- Prefer a small set of reusable components and a mobile-first responsive layout. Run available TypeScript/build checks, inspect diffs, and request review through a PR. No untested production release.

## Completion definition
A visitor arriving from Instagram can understand what we do, for whom, compare three offerings, explore an appropriate build/cloud alternative, and submit an inquiry successfully. The site should look like a real boutique studio while remaining honest that customer photography and supplier pricing are still being developed.

## Priority
Implement first; avoid a lengthy strategy report. Summarize changed files, tested flows, pending verifications and a preview link if one exists.
