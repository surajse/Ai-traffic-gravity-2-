# Changelog

All notable changes to AI Traffic Gravity are documented in this file.

## [0.1.0] — 2026-12-26 (MVP Launch Candidate)

### Added
- **Week 1 — MIT Core (`packages/*`):**
  - `@aitrafficgravity/shared-types`: Zod telemetry, audit, metrics, and billing FSM schemas (`1,000` `fast-check` property cases).
  - `@aitrafficgravity/bot-registry`: `15` tracked AI crawler tokens with official operator JSON feeds and daily sync workflow (`.github/workflows/sync-bot-registry.yml`).
  - `@aitrafficgravity/verifier`: Dual-stack IPv4 radix tree + IPv6 128-bit prefix matcher, Web Crypto Ed25519 `Signature-Agent` verifier, `getTrustedClientIp()`, `hashClientIpDaily()`, and shared SSRF validator (`10,000` `fast-check` property cases).
- **Week 2 — Edge Ingestion & CLI:**
  - `apps/ingest-worker` (AGPLv3): Hono Worker with Workers Analytics Engine writes (`indexes: [site_id]`) and batched gzip JSONL R2 archival with retry retention.
  - `apps/api` (AGPLv3): SSRF-hardened `POST /v1/public/audit` with DoH A/AAAA checks.
  - `@aitrafficgravity/cli` (MIT): `aitrafficgravity audit <url> [--json]`.
- **Week 3 — Control Plane, Auth, Cache & Billing:**
  - Neon Postgres Drizzle schema with composite tenant FKs and forced `org_id` Row-Level Security (`0001_init_rls.sql`).
  - Better Auth (GitHub/Google OAuth primary, email/password disabled) with fail-closed origin allow-list and CSRF checks.
  - Upstash Redis REST dashboard cache (`300 s` TTL, collision-free encoded keys) and monotonic Lua token-bucket rate limiter.
  - Polar.sh `BillingProvider` adapter and `POST /v1/webhooks/polar` (`v1,` HMAC-SHA256, replay window, `UNIQUE(external_event_id)` idempotency, FSM transitions).
  - Single-org `infra/docker-compose.yml` self-hosting stack with `infra/.env.selfhost.example`.
- **Week 4 — Dashboard SPA, Policy Studio & E2E Replay:**
  - `apps/dashboard` (AGPLv3): React 19 + Vite + Tailwind + Apache ECharts targeting Cloudflare Pages (Light default + Dark toggle).
  - `@aitrafficgravity/policy` (MIT): Shared generator for `robots.txt`, Cloudflare WAF expressions, Nginx `map`, and RSL `license.xml` with Googlebot block warning and Copy/Download exports.
  - `npm run verify:e2e`: Reproducible 500-event replay verifying `5` R2 PUT batches and `0` raw IP leaks.
- **Week 5 — MIT Client SDKs & Static Marketing/Docs Site:**
  - `@aitrafficgravity/sdk-cloudflare` (`125` lines), `@aitrafficgravity/sdk-nextjs` (`133` lines), `@aitrafficgravity/sdk-node` (`135` lines): fail-open, `500 ms` abort timeout, referer query scrubbing, manual redirects, HTTPS/localhost endpoint validation, daily-salted SHA-256 IP hashing.
  - `apps/marketing-site` (MIT): Static Astro + Starlight marketing site & docs with `15` programmatic `/bots/<id>/` SEO pages, validated `JSON-LD`, and gated manual Hostinger OpenSSH SFTP workflow.
- **Week 6 — Transparency Page & Launch Readiness:**
  - Public `/live` dogfooding transparency page (Next.js preview `app/live/page.tsx` + static `apps/marketing-site/src/pages/live.astro`) backed by `MetricsResponseSchema` and clearly labeled as the `Verified 500-Event Replay Baseline`.
  - `docs/LAUNCH_KIT.md` with Polar.sh verification checklist, production cutover / SHA-pinning guide, and launch copy.

### Security
- Completed Week 2, Week 3, and Week 4–5 `/hostile-review` audits with failing regression tests first (**65/65** tests passing across **18** suites).
- Hardened `scripts/check-oss-boundaries.mjs` against multiline, re-export, dynamic backtick, `.astro`/`.mdx`, and MIT→AGPLv3 import bypasses.
- Hardened `MarketingLayout.astro` and `build-static-verify.ts` against `JSON-LD` `</script>` breakout, unsafe external link schemes, secret leaks, and path traversal.
- Replaced third-party SFTP GitHub Action with `workflow_dispatch`-only native OpenSSH `sftp` using `env:`-bound secrets and mandatory `HOSTINGER_SFTP_KNOWN_HOSTS`.
