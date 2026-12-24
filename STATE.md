# STATE.md — AI Traffic Gravity Live State

- **Current Phase:** Week 2 Hardened (`/hostile-review` passed) → Ready for Week 3 (`Neon Postgres RLS`, `Better Auth`, `Upstash Redis`, `Polar.sh`, `infra/docker-compose.yml`)
- **Last Verified Date:** 2026-12-24
- **Preview App:** Live Next.js 15 preview on port 3000 (`lib/schemas.ts`, `lib/bot-registry.ts`, `lib/verifier.ts`, and `lib/ssrf.ts` cleanly re-export from MIT `packages/*`).
- **Passing Checks (verified 2026-12-24):**
  - `node scripts/check-oss-boundaries.mjs` → PASSED (scanned: `packages, apps, lib, components, app`; 0 violations)
  - `node scripts/verify-skills.mjs` → PASSED (7/7 valid Antigravity 2.0 skills)
  - `node packages/bot-registry/scripts/sync-registry.mjs --dry-run` → **7/7 official JSON feeds fetched** (`oai-searchbot`: 39, `chatgpt-user`: 364, `gptbot`: 18, `perplexitybot`: 21, `perplexity-user`: 10, `googlebot`: 317 via canonical `common-crawlers.json`, `applebot-extended`: 24)
  - `npx --yes tsx --test` (all 9 suites + 5 hostile regression tests) → **41/41 passed** (`0` failed, including **11,000** `fast-check` property cases)
  - `npx --yes tsx apps/ingest-worker/scripts/bench-ingest.mjs` → `verifyOnly` (`5,000` iters): `avgCpuMs=0.00600`, `p50=0.00178 ms`, `p95=0.00706 ms`, `p99=0.00913 ms`; `fullRoute` (`2,000` iters): `avgCpuMs=0.5450`, `p50=0.4082 ms`, `p95=1.1204 ms`, `p99=2.8728 ms`
  - `npm run lint` & `npm run build` → PASSED (`eslint .` clean, production Next.js 15 build succeeded)
- **Residual Risks Documented:**
  - **DNS Lookup-to-Fetch Window (Workers):** Web-standard `fetch()` cannot pin raw socket IPs inside Cloudflare Workers isolates; rely on Cloudflare egress blocking private/local/metadata ranges in production (and pin sockets if running self-hosted Node).
  - **Transitive Lockfile Advisories:** `bun audit` surfaced advisories only in pre-installed tooling packages (`firebase-tools`, `eslint-config-next`, `@tailwindcss/*`, `postcss`); `hono` and `zod` reported none.
- **Exact Next Vertical Slice (Week 3):**
  - Neon Postgres Drizzle schema + mandatory `org_id` RLS, Better Auth (GitHub & Google OAuth primary), Upstash Redis cache/rate limiter, Polar.sh webhook HMAC + `UNIQUE(external_event_id)` transaction idempotency, and `infra/docker-compose.yml`.
