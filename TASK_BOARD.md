# TASK_BOARD.md — AI Traffic Gravity MVP & Roadmap

## Phase 0 — Antigravity 2.0 Operating System & Preview Workbench
- [x] Deep blueprint audit & conflict resolution (Startup Blueprint + 200-Q Debate + Final Master Blueprint)
- [x] Minimal `AGENTS.md` (<60 lines) + Next-Prompt Autopilot Protocol
- [x] `.agents/hooks.json` deterministic one-way-door & boundary hooks
- [x] 7 custom Antigravity 2.0 skills (`/next-prompt`, `/reframe`, `/sharpen`, `/verify`, `/correct`, `/hostile-review`, `/no-prose`)
- [x] Persistent memory brain (`STATE.md`, `TASK_BOARD.md`, `DECISION_LOG.md`)
- [x] Open-core root skeleton (`pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `LICENSE`, `ee/LICENSE`, `TRADEMARK.md`, `scripts/check-oss-boundaries.mjs`)
- [x] Interactive White Minimalist web workbench (Homepage + SSRF-hardened `/api/audit`, `/dashboard`, `/policy`, `/bots`, `/blueprint`)

## Week 1 — Monorepo Core, Bot Registry & Verifier
- [x] `packages/shared-types` (MIT): Zod schemas for telemetry events, bot identities, API responses, and billing state machine (1,000 `fast-check` cases passing)
- [x] `packages/bot-registry` (MIT): Official JSON IP CIDR feeds for OpenAI, Anthropic, Perplexity, Google, Meta, Apple, Cohere, Mistral (+ ByteDance, Common Crawl) + daily `.github/workflows/sync-bot-registry.yml` PR workflow
- [x] `packages/verifier` (MIT): Pre-compiled IPv4 radix tree + IPv6 128-bit prefix matcher + Web Crypto `Signature-Agent` Ed25519 verifier + `getTrustedClientIp()` + `hashClientIpDaily()` + 10,000-case `fast-check` property suite

## Week 2 — Edge Ingestion & Public Audit Worker
- [x] `apps/ingest-worker` (AGPLv3): Hono on Cloudflare Workers → WAE hot writes (`indexes: [site_id]`, `verifyOnly` p99 `0.00957 ms`, full route `avgCpuMs` `0.5550 ms` / `p95` `0.8801 ms`) + batched gzip JSONL R2 flush
- [x] `apps/api` (AGPLv3): Production SSRF-hardened `POST /v1/public/audit` endpoint (shared `@aitrafficgravity/verifier` checks + DoH A/AAAA rebinding guard) + `packages/cli` (MIT, `aitrafficgravity audit <url> [--json]`)
- [x] `packages/bot-registry`: Pinned canonical non-redirect Google `common-crawlers.json` feed (317 live CIDRs fetched under `redirect: 'manual'`)

## Week 3 — Control Plane, Auth & Billing
- [x] Neon Postgres Drizzle schema (`apps/api/src/db/schema.ts`) + mandatory forced `org_id` Row-Level Security migration (`0001_init_rls.sql`) + fail-closed tenant repo
- [x] Better Auth config (`apps/api/src/auth.ts`, GitHub & Google OAuth primary, email/password disabled) + `getSessionOrgContext()` middleware
- [x] Upstash Redis REST dashboard SQL cache (`300 s` TTL, `orgId`/`siteId` scoped) + fail-open per-key token-bucket rate limiter (`apps/api/src/cache.ts`)
- [x] Polar.sh MoR `BillingProvider` adapter + `POST /v1/webhooks/polar` with Web Crypto HMAC-SHA256, replay window, `UNIQUE(external_event_id)` idempotency & billing FSM enforcement
- [x] `infra/docker-compose.yml` single-org self-hosting bundle + runnable Node 22 server entrypoints + `.env.example` placeholders
- [x] Week 3 `/hostile-review` (6 verified defects reproduced & fixed: composite tenant FKs + `NULLIF` RLS, auth/CORS/CSRF hardening, collision-free cache keys + monotonic Lua token bucket + bounded REST bodies, strict `v1,` webhook sigs + ISO date + required plan + HTTPS returnUrl, bounded Node server streaming/timeouts, Redis healthcheck + non-root containers)

## Week 4 — Production Dashboard & Policy Studio
- [x] `apps/dashboard` (AGPLv3): React + Vite + Tailwind + ECharts on Cloudflare Pages (Light default + Dark toggle, `wrangler.toml`, `_redirects`)
- [x] Policy & RSL Studio (`packages/policy` MIT shared source of truth: `robots.txt`, Cloudflare WAF expression, Nginx `map`, RSL `license.xml`, Copy + Download exports)
- [x] Empirical `npm run verify:e2e` 500-event replay (5 batched R2 PUTs, 0 raw IP leaks, Dark AI confidence `0.77`) + Playwright browser verification

## Week 5 — SDKs, CLI & Hostinger Marketing Site
- [x] MIT SDKs (`sdk-cloudflare`, `sdk-nextjs`, `sdk-node`) under 150 lines (`125`/`133`/`135`), fail-open, `500 ms` abort timeout, trusted IP headers + Web Crypto SHA-256 daily salt
- [x] Astro + Starlight marketing site & docs on Hostinger Business (`apps/marketing-site`, `output: 'static'`) with gated `.github/workflows/deploy-marketing.yml` SFTP deploy template
- [x] Programmatic SEO `/bots/<bot-name>` reference pages (`15` crawlers) + valid `JSON-LD` (`SoftwareApplication`, `FAQPage`, `Organization`)

## Week 6 — Hardening & Public Launch
- [x] Hostile security review (`/hostile-review` across Weeks 4–5: 6 verified findings reproduced & fixed across SDKs, Policy/RSL, Dashboard SPA, Marketing JSON-LD, Hostinger SFTP workflow & OSS boundary scanner; **65/65** tests across 18 suites)
- [x] Public GitHub repo launch kit (`README.md`, `CHANGELOG.md`, `docs/LAUNCH_KIT.md` with Show HN, Product Hunt, `r/selfhosted` / `r/SEO` / `r/webdev`, X thread — posting remains human-gated)
- [x] Live dogfooding page (`/live` in Next.js preview & static `apps/marketing-site/dist/live/index.html`, `MetricsResponseSchema`-validated baseline) + Polar.sh live checkout & cutover checklist (`docs/LAUNCH_KIT.md` — live calls remain human-gated)

## Post-MVP Backlog (Phases 2–4)
- [x] **Phase 2 Slice 1:** Dark AI probabilistic attribution engine (`packages/attribution`, MIT, 72h default window, calibrated `[0, 1]` confidence + signal breakdown, `fast-check` monotonicity/boundedness/zero-PII tests), multi-provider revenue webhook adapters (`apps/api/src/revenue` for Stripe/Polar/Paddle/Shopify with HMAC-SHA256, ±5 min replay window, idempotent dedupe, exact-cent FSM, refund/cancel handling), and XSS-safe embeddable SVG badge (`GET /v1/public/badge/:siteId`, `GET /api/badge`, `/live` & dashboard snippet cards)
- [x] **Phase 2 Slice 1 `/hostile-review`:** 6 verified findings reproduced with failing tests first and fixed at root cause (`packages/attribution`, `apps/api/src/revenue`, `apps/api/src/index.ts`, `app/api/badge/route.ts`, badge snippet components; **86/86** tests across 21 suites)
- [ ] **Phase 2 Slice 2 (Months 2–4):** Edge Markdown serving (AXP), metered & BYOK citation probes, Slack/Discord anomaly alerts
- [ ] **Phase 3 (Months 5–12):** Agency white-label CNAME portals (`/ee`), Enterprise SAML/OIDC SSO + SCIM + Ed25519 air-gapped license keys (`/ee`), official MCP server + auto-PR GitHub App
- [ ] **Phase 4 (Months 12–24+):** RSL + Web Bot Auth Pay-Per-Crawl clearinghouse (`crawler-exact-price`) & global AI Gravity Benchmark Index API
