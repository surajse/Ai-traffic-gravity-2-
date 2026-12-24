# STATE.md — AI Traffic Gravity Live State

- **Current Phase:** Week 1 Complete → Ready for Week 2 (`apps/ingest-worker`, `apps/api`, `packages/cli`)
- **Last Verified Date:** 2026-12-24
- **Preview App:** Live Next.js 15 preview on port 3000 (`lib/schemas.ts`, `lib/bot-registry.ts`, `lib/verifier.ts` now cleanly re-export from MIT `packages/*`).
- **Passing Checks (verified 2026-12-24):**
  - `node scripts/check-oss-boundaries.mjs` → PASSED (scanned: `packages, apps, lib, components, app`; 0 violations)
  - `node scripts/verify-skills.mjs` → PASSED (7/7 valid Antigravity 2.0 skills)
  - `node packages/bot-registry/scripts/sync-registry.mjs --dry-run` → fetched live official CIDRs (OpenAI `oai-searchbot`: 39, `chatgpt-user`: 364, `gptbot`: 18; Perplexity `perplexitybot`: 21, `perplexity-user`: 10; Apple `applebot-extended`: 24; Google `googlebot` returned `HTTP 301` under `redirect: 'manual'`)
  - `npx --yes tsx --test` (all 6 suites: `shared-types`, `bot-registry`, `verifier`, `lib/ssrf`, `lib/verifier`, `lib/policy`) → **23/23 passed** (including **11,000** `fast-check` property cases: 1,000 billing state machine + 10,000 verifier/CIDR/IPv6/IP/Dark AI)
  - `npm run lint` & `npm run build` → PASSED (`eslint .` clean, production Next.js 15 build succeeded)
- **Active Note / Follow-Up:** Confirm canonical non-redirect URL for `googlebot.json` (returned `HTTP 301` under `redirect: 'manual'` during dry-run sync).
- **Exact Next Vertical Slice (Week 2):**
  - `apps/ingest-worker` (AGPLv3, Hono on Cloudflare Workers → WAE hot writes `<1.5 ms` p99 CPU + batched R2 archival) + `apps/api` SSRF-hardened `/v1/public/audit` + `packages/cli` (MIT, `npx aitrafficgravity audit <url>`).
