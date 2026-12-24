# STATE.md — AI Traffic Gravity Live State

- **Current Phase:** Week 2 Complete → Ready for `/hostile-review` on Week 2 SSRF + ingest auth/headers, then Week 3 (`Neon Postgres RLS`, `Better Auth`, `Upstash Redis`, `Polar.sh`)
- **Last Verified Date:** 2026-12-24
- **Preview App:** Live Next.js 15 preview on port 3000 (`lib/schemas.ts`, `lib/bot-registry.ts`, `lib/verifier.ts`, and `lib/ssrf.ts` cleanly re-export from MIT `packages/*`).
- **Passing Checks (verified 2026-12-24):**
  - `node scripts/check-oss-boundaries.mjs` → PASSED (scanned: `packages, apps, lib, components, app`; 0 violations)
  - `node scripts/verify-skills.mjs` → PASSED (7/7 valid Antigravity 2.0 skills)
  - `node packages/bot-registry/scripts/sync-registry.mjs --dry-run` → **7/7 official JSON feeds fetched** (`oai-searchbot`: 39, `chatgpt-user`: 364, `gptbot`: 18, `perplexitybot`: 21, `perplexity-user`: 10, `googlebot`: 317 via canonical `common-crawlers.json`, `applebot-extended`: 24)
  - `npx --yes tsx --test` (all 9 suites: `shared-types`, `bot-registry`, `verifier`, `cli`, `ingest-worker`, `api`, `lib/ssrf`, `lib/verifier`, `lib/policy`) → **36/36 passed** (`0` failed, including **11,000** `fast-check` property cases; `ingest-worker` 4/4 re-verified after `ExecutionContext` type cleanup)
  - `npx --yes tsx apps/ingest-worker/scripts/bench-ingest.mjs` → `verifyOnly` (`5,000` iters): `avgCpuMs=0.00600`, `p50=0.00096 ms`, `p95=0.00652 ms`, `p99=0.00957 ms`; `fullRoute` (`2,000` iters): `avgCpuMs=0.5550`, `p50=0.3729 ms`, `p95=0.8801 ms`, `p99=3.8496 ms` (Node wall-clock p99 includes libuv/GC jitter; re-measure real Wrangler CPU ms pre-production)
  - `npm run lint` & `npm run build` → PASSED (`eslint .` clean, production Next.js 15 build succeeded)
- **Active Note / Follow-Up:** Run cross-model `/hostile-review` on Week 2 (`apps/api` SSRF + `apps/ingest-worker` auth/header trust) before advancing to Week 3; measure live Wrangler CPU time during staging deployment.
- **Exact Next Vertical Slice (Week 3):**
  - Neon Postgres Drizzle schema + mandatory `org_id` RLS, Better Auth (GitHub & Google OAuth primary), Upstash Redis cache/rate limiter, Polar.sh webhook HMAC + `UNIQUE(external_event_id)` transaction idempotency, and `infra/docker-compose.yml`.
