# AI Traffic Gravity (`aitrafficgravity.com`) — AGENTS.md

Minimal, irreducible engineering invariants. Enforce mechanical rules via TypeScript, Zod, ESLint, tests, and `.agents/hooks.json`—not prose.

## Core Boundaries
- **Open-Core Isolation:** `packages/*` (MIT) and open-source `apps/*` (AGPLv3; `apps/marketing-site` MIT) must NEVER import from `ee/` (proprietary). Run `node scripts/check-oss-boundaries.mjs` before commit.
- **Zero-PII Edge Telemetry:** Verify bot IPs in memory; store only `verification_status` + `asn_org` + daily-salted SHA-256 hash. Never store raw IPs, cookies, or card data.
- **Trusted IP Headers Only:** Never trust raw `X-Forwarded-For` for bot verification; use `CF-Connecting-IP`, `x-vercel-forwarded-for`, or socket remote address via `getTrustedClientIp()`.
- **Fail-Open MIT SDKs:** Keep client SDKs `<150` lines, non-blocking (`ctx.waitUntil`), wrapped in `try/catch`, with a `500 ms` abort timeout.
- **SSRF Guardrails:** Public audit (`/v1/public/audit` & `/api/audit`) allows `https://` public hostnames only; blocks loopback, RFC 1918, link-local (`169.254.169.254`), `4s` timeout, `512 KB` read cap.
- **Billing Idempotency:** Verify Polar.sh HMAC signatures and enforce Postgres `UNIQUE(external_event_id)` in one transaction. Reject illegal state transitions.

## Locked $0/mo Stack
- Marketing/Docs: Astro + Starlight on Hostinger Business (static only).
- Dashboard: React + Vite + Tailwind on Cloudflare Pages (never Vercel Hobby).
- Edge Ingest/API: Cloudflare Workers (Hono, `<1.5 ms` p99 CPU) + WAE + batched R2 Parquet.
- DB/Auth/Cache/Billing: Neon Postgres (Drizzle + RLS) · Better Auth (OAuth primary) · Upstash Redis · Polar.sh MoR.

## One-Way Doors (Human Approval Required)
Never run `npm publish`, `wrangler deploy --env production`, production DB/Drizzle migrations, `git push --force`, live payment key updates, or bulk emails without explicit approval.

## Empirical Standard
Never report "done" from a build log alone. Run unit/property tests, check boundary scripts, measure runtime CPU when touching ingestion, and verify UI changes in a real browser.

## Next-Prompt Autopilot Protocol
Whenever the user types **"Provide me the next prompt—what should I do now?"** or invokes `/next-prompt`:
1. Inspect live ground truth: `git status --short`, `git log -n 5 --oneline`, `STATE.md`, `TASK_BOARD.md`, `DECISION_LOG.md`, and current test status.
2. Select the single highest-leverage next vertical slice (fix broken tests first; run `/hostile-review` on a separate model family after Auth/Billing/RLS/SSRF changes; otherwise advance the next MVP task in dependency order).
3. Recommend Antigravity 2.0 controls: session action (`Continue here` | `/compact` | `/fork`), Gemini Helium `/effort` level (`low`–`max`) or `/model` switch, and leading slash command.
4. Output ONE copy-paste-ready prompt in a fenced block with explicit scope, empirical proof command, and one-way-door guardrails.
5. End with a 2-line **"What This Unlocks Next"** preview.
