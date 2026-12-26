# STATE.md — AI Traffic Gravity Live State

- **Current Phase:** Week 4 Complete (`apps/dashboard` Cloudflare Pages SPA, shared `@aitrafficgravity/policy` studio & 500-event E2E replay verified) → Ready for Week 5 (MIT SDKs & Astro/Starlight marketing site/docs)
- **Last Verified Date:** 2026-12-26
- **Preview App:** Next.js 15 workbench (`lib/schemas.ts`, `lib/bot-registry.ts`, `lib/verifier.ts`, `lib/ssrf.ts`, and `lib/policy.ts` cleanly re-export from MIT `packages/*`).
- **Passing Checks (verified 2026-12-26):**
  - `node scripts/check-oss-boundaries.mjs` → PASSED (scanned: `packages, apps, lib, components, app`; 0 violations)
  - `npx --yes tsx --test` (all 13 suites: `shared-types`, `bot-registry`, `verifier`, `policy`, `cli`, `ingest-worker`, `api`, `api/db`, `api/week3`, `api/week3-hostile`, `lib/ssrf`, `lib/verifier`, `lib/policy`) → **55/55 passed** (`0` failed, including **11,000** `fast-check` property cases)
  - `npx --yes tsx scripts/verify-e2e.ts` (`npm run verify:e2e`) → **PASS** (`acceptedEvents: 500`, `verifiedBots: 250`, `spoofedBots: 100`, `humanAiReferrals: 100`, `darkAiCandidates: 50`, `darkAiSampleConfidence: 0.77`, `waePoints: 500`, `r2PutBatches: 5`, `archivedRecords: 500`, `rawIpLeaks: 0`, `rejectedEmptyBatchStatus: 400`, `rejectedOversizedPayloadStatus: 413`, `metricsEngines: 3`)
  - `npx vite build --config apps/dashboard/vite.config.ts` → PASSED (`2.28s`, `apps/dashboard/dist/` with `_redirects` SPA fallback)
  - `eslint .` & `next build` → PASSED (0 lint errors, production Next.js 15 build succeeded)
  - Headless Chromium (`playwright-cli` at `1440x900`) → PASSED on both live Next.js preview (`http://localhost:3000/dashboard`, `http://localhost:3000/policy` with Copy & Download) and built `apps/dashboard/dist` SPA (Overview ECharts dual-axis trend & operator breakdown, Policy & RSL Studio, Light/Dark toggle; 0 console errors/warnings)
  - Dev Server Launcher (`scripts/dev-next.mjs`) → PASSED (`node scripts/dev-next.mjs --port 3000 --host 0.0.0.0` maps Vite-style `--host` to Next.js `-H` and pins `PORT=3000` to avoid colliding with nginx on `PORT=8080`; `/`, `/dashboard`, and `/policy` return `200 OK` on both `:3000` and `:8080`)
  - Preview Env Blocker Resolved (2026-12-26) → Moved 18 backend/self-host env placeholders (`NEON_DATABASE_URL`–`ALLOWED_ORIGINS`) from root `.env.example` to `infra/.env.selfhost.example` and updated `infra/docker-compose.yml` comment; root `.env.example` now holds only `GEMINI_API_KEY` and `APP_URL`. `npx --yes tsx --test lib/*.test.ts` → **11/11 passed** (`0` failed); `check-oss-boundaries.mjs` → `0` violations.
- **Residual Risks Documented:**
  - **DNS Lookup-to-Fetch Window (Workers):** Web-standard `fetch()` cannot pin raw socket IPs inside Cloudflare Workers isolates; rely on Cloudflare egress blocking private/local/metadata ranges in production.
  - **Pre-Installed Tooling Advisories:** `bun audit` found zero advisories in `hono`, `zod`, `drizzle-orm`, or `better-auth`; advisories remain confined to pre-installed tooling packages.
  - **Live DB/Redis/Polar Execution:** Execute Neon migrations and live webhook tests only after staging credentials are configured and human-confirmed.
- **Exact Next Vertical Slice:**
  - Build Week 5: MIT client SDKs (`packages/sdk-cloudflare`, `packages/sdk-nextjs`, `packages/sdk-node`, each <150 lines, fail-open, `500 ms` abort timeout) and static Astro + Starlight marketing/docs site (`apps/marketing-site`) targeting Hostinger Business with programmatic `/bots/<bot-name>` SEO pages + `JSON-LD`.
