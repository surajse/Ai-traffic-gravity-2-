# STATE.md — AI Traffic Gravity Live State

- **Current Phase:** Week 3 Complete → Ready for `/hostile-review` on Week 3 Auth/RLS/Polar.sh webhooks, then Week 4 (`apps/dashboard` React + Vite + ECharts & Policy/RSL Studio)
- **Last Verified Date:** 2026-12-24
- **Preview App:** Live Next.js 15 preview on port 3000 (`lib/schemas.ts`, `lib/bot-registry.ts`, `lib/verifier.ts`, and `lib/ssrf.ts` cleanly re-export from MIT `packages/*`).
- **Passing Checks (verified 2026-12-24):**
  - `node scripts/check-oss-boundaries.mjs` → PASSED (scanned: `packages, apps, lib, components, app`; 0 violations)
  - `node scripts/verify-skills.mjs` → PASSED (7/7 valid Antigravity 2.0 skills)
  - `node packages/bot-registry/scripts/sync-registry.mjs --dry-run` → **7/7 official JSON feeds fetched** (`oai-searchbot`: 39, `chatgpt-user`: 364, `gptbot`: 18, `perplexitybot`: 21, `perplexity-user`: 10, `googlebot`: 317 via canonical `common-crawlers.json`, `applebot-extended`: 24)
  - `npx --yes tsx --test` (all 11 suites: `shared-types`, `bot-registry`, `verifier`, `cli`, `ingest-worker`, `api`, `api/db`, `api/week3`, `lib/ssrf`, `lib/verifier`, `lib/policy`) → **49/49 passed** (`0` failed, including **11,000** `fast-check` property cases)
  - `npx --yes tsx apps/ingest-worker/scripts/bench-ingest.mjs` → `verifyOnly` (`5,000` iters): `avgCpuMs=0.00000`, `p50=0.00138 ms`, `p95=0.00826 ms`, `p99=0.01013 ms`; `fullRoute` (`2,000` iters): `avgCpuMs=0.5050`, `p50=0.3785 ms`, `p95=0.8001 ms`, `p99=2.2005 ms`
  - `npm run lint` & `npm run build` → PASSED (`eslint .` clean, production Next.js 15 build succeeded)
- **Residual Risks Documented:**
  - **DNS Lookup-to-Fetch Window (Workers):** Web-standard `fetch()` cannot pin raw socket IPs inside Cloudflare Workers isolates; rely on Cloudflare egress blocking private/local/metadata ranges in production (and pin sockets if running self-hosted Node).
  - **Live DB/Redis/Polar Execution:** Week 3 RLS migration SQL (`0001_init_rls.sql`), Better Auth OAuth, Upstash Redis, and Polar.sh checkout are unit-tested locally; execute migrations and live webhook tests only after staging credentials are configured and human-confirmed.
- **Exact Next Vertical Slice:**
  - Trigger `/hostile-review` on Week 3 Auth/RLS/Polar webhooks, then build Week 4 (`apps/dashboard` React + Vite + Tailwind + ECharts on Cloudflare Pages + Policy/RSL Studio + `verify:e2e` 500-event replay).
