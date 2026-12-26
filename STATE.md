# STATE.md — AI Traffic Gravity Live State

- **Current Phase:** Week 3 Complete & Hostile-Reviewed (6 verified findings fixed) → Ready for Week 4 (`apps/dashboard` React + Vite + ECharts & Policy/RSL Studio)
- **Last Verified Date:** 2026-12-26
- **Preview App:** Live Next.js 15 preview on port 3000 (`lib/schemas.ts`, `lib/bot-registry.ts`, `lib/verifier.ts`, and `lib/ssrf.ts` cleanly re-export from MIT `packages/*`).
- **Passing Checks (verified 2026-12-26):**
  - `node scripts/check-oss-boundaries.mjs` → PASSED (scanned: `packages, apps, lib, components, app`; 0 violations)
  - `node scripts/verify-skills.mjs` → PASSED (7/7 valid Antigravity 2.0 skills)
  - `node packages/bot-registry/scripts/sync-registry.mjs --dry-run` → **7/7 official JSON feeds fetched** (`oai-searchbot`: 39, `chatgpt-user`: 364, `gptbot`: 18, `perplexitybot`: 21, `perplexity-user`: 10, `googlebot`: 317 via canonical `common-crawlers.json`, `applebot-extended`: 24)
  - `npx --yes tsx --test` (all 12 suites: `shared-types`, `bot-registry`, `verifier`, `cli`, `ingest-worker`, `api`, `api/db`, `api/week3`, `api/week3-hostile`, `lib/ssrf`, `lib/verifier`, `lib/policy`) → **54/54 passed** (`0` failed, including **11,000** `fast-check` property cases)
  - `npx --yes tsx apps/ingest-worker/scripts/bench-ingest.mjs` → `verifyOnly` (`5,000` iters): `avgCpuMs=0.00400`, `p50=0.00139 ms`, `p95=0.00679 ms`, `p99=0.01023 ms`; `fullRoute` (`2,000` iters): `avgCpuMs=0.4300`, `p50=0.3551 ms`, `p95=0.5881 ms`, `p99=1.4813 ms`
  - `npm run lint` & `npm run build` → PASSED (`eslint .` clean, production Next.js 15 build succeeded)
- **Residual Risks Documented:**
  - **DNS Lookup-to-Fetch Window (Workers):** Web-standard `fetch()` cannot pin raw socket IPs inside Cloudflare Workers isolates; rely on Cloudflare egress blocking private/local/metadata ranges in production (and pin sockets if running self-hosted Node).
  - **Pre-Installed Tooling Advisories:** `bun audit` found zero advisories in `hono`, `zod`, `drizzle-orm`, or `better-auth`; 33 advisories (23 high, 10 moderate) are confined to pre-installed tooling/transitive packages (`firebase-tools`, `eslint`/`eslint-config-next`, `postcss`/`@tailwindcss/*`, `@google/genai` → `uuid`).
  - **Live DB/Redis/Polar Execution:** Week 3 RLS migration SQL (`0001_init_rls.sql`), Better Auth OAuth, Upstash Redis, and Polar.sh checkout are unit-tested locally; execute migrations and live webhook tests only after staging credentials are configured and human-confirmed.
- **Exact Next Vertical Slice:**
  - Build Week 4 (`apps/dashboard` React + Vite + Tailwind + ECharts on Cloudflare Pages, Light default + Dark toggle + Policy/RSL Studio + `verify:e2e` 500-event replay).
