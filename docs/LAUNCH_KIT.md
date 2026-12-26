# AI Traffic Gravity — v0.1 Launch Kit & Cutover Checklists

> **One-Way-Door Rule:** Every item below that touches live billing, production databases, DNS, public registries, or Hostinger SFTP requires explicit human confirmation before execution.

---

## 1. Polar.sh Live Checkout & Webhook Verification Checklist

Locked USD catalog (`$0 Free / $29 Pro / $99 Growth / $249 Agency / $999+ Enterprise`):

- [ ] **Sandbox products mapped:** Verify Polar.sh product IDs match `POLAR_PRODUCT_PRO`, `POLAR_PRODUCT_GROWTH`, and `POLAR_PRODUCT_AGENCY` in staging secrets (never in root `.env.example`).
- [ ] **HTTPS return URL check:** Confirm `createCheckoutUrl()` accepts only `https://` return URLs (or `localhost` `http://` in local dev) and rejects open redirects.
- [ ] **Webhook signature validation (`POST /v1/webhooks/polar`):**
  - Confirm strict `v1,<64-hex>` HMAC-SHA256 verification using `POLAR_WEBHOOK_SECRET` with constant-time compare.
  - Confirm empty/missing secret fails closed before reading the body.
  - Confirm missing, non-numeric, or outside-±5-minute `webhook-timestamp` headers return HTTP `401`.
- [ ] **Idempotency & transaction ordering:**
  - Replay the same `webhook-id` twice → verify `UNIQUE(external_event_id)` prevents duplicate quota/credit updates.
  - Simulate a transient handler error → verify the transaction rolls back so the event is **not** permanently marked processed.
- [ ] **FSM transition verification:**
  - `subscription.active` → sets plan (`pro`/`growth`/`agency`) from required `metadata.plan` and allocates monthly probe credits.
  - `subscription.canceled` / `subscription.revoked` → resets plan to `free` and `probeCreditsRemaining` to `0`.
  - `subscription.renewed` on a `canceled` subscription → rejected as an illegal transition without explicit reactivation.
- [ ] **Live smoke purchase & refund:** After switching from sandbox to live Polar keys, run one real minimum-tier checkout and refund via Polar dashboard; verify downgrade back to `free`.

---

## 2. Production Cutover & SHA-Pinning Checklist

### GitHub Actions Supply-Chain Pinning
- [ ] In `.github/workflows/deploy-marketing.yml`, replace mutable tags with verified immutable 40-char commit SHAs before enabling `production-marketing`:
  - `actions/checkout@<40-char-sha> # v4`
  - `pnpm/action-setup@<40-char-sha> # v4`
  - `actions/setup-node@<40-char-sha> # v4`
- [ ] Verify `.github/workflows/sync-bot-registry.yml` uses least-privilege permissions (`contents: write`, `pull-requests: write` only).

### Hostinger Business Static Marketing Site (`aitrafficgravity.com`)
- [ ] Capture Hostinger SSH host fingerprint via `ssh-keyscan -p <PORT> <HOST>` and verify out-of-band against Hostinger hPanel.
- [ ] Store secrets in GitHub Environment `production-marketing`: `HOSTINGER_SFTP_HOST`, `HOSTINGER_SFTP_PORT`, `HOSTINGER_SFTP_USER`, `HOSTINGER_SFTP_SSH_KEY`, and `HOSTINGER_SFTP_KNOWN_HOSTS`.
- [ ] Keep `vars.ENABLE_HOSTINGER_SFTP` unset until ready; run `workflow_dispatch` with `confirm_deploy: DEPLOY`.
- [ ] Confirm `https://aitrafficgravity.com/`, `/bots/`, `/bots/oai-searchbot/`, `/live/`, and `/docs/` return `200 OK` with valid `JSON-LD` in Google Rich Results Test.

### Neon Postgres, Upstash Redis & Cloudflare Cutover
- [ ] Run `apps/api/src/db/migrations/0001_init_rls.sql` on staging Neon Postgres first; verify `rowsecurity = true` and `forcerowsecurity = true` on all 8 tenant tables plus composite `(org_id, site_id)` foreign keys.
- [ ] Configure Upstash Redis REST URL/TOKEN and confirm `GET /v1/metrics` caches for `300 s` TTL with encoded tenant keys.
- [ ] Deploy `apps/ingest-worker` to Cloudflare Workers staging and measure real Wrangler CPU ms (target `< 1.5 ms` p99, `10 ms` hard cap).
- [ ] Deploy `apps/dashboard` to Cloudflare Pages (`apps/dashboard/wrangler.toml`, `_redirects` SPA fallback — never Vercel Hobby).
- [ ] Rotate `DAILY_IP_SALT` / `API_KEY_PEPPER` and Better Auth OAuth credentials (GitHub & Google) for production.

---

## 3. Public Launch Copy (Zero-Buzzword Edition)

### Show HN
**Title:** `Show HN: AI Traffic Gravity – Open-source edge AI bot verification & referral attribution`

**Body:**
I built AI Traffic Gravity because most analytics tools either trust spoofable `User-Agent` headers or drop cookies that miss AI crawler traffic completely.

What it does:
- Verifies 15 official AI crawlers (OpenAI, Google, Anthropic, Perplexity, Meta, Apple, Cohere, Mistral, ByteDance, Common Crawl) at the edge using pre-compiled IPv4/IPv6 CIDR radix trees plus Web Bot Auth Ed25519 `Signature-Agent` verification.
- Separates real crawlers from spoofed UAs hitting from untrusted IP space.
- Stores zero raw IPs or cookies — platform-trusted headers only (`CF-Connecting-IP`, `x-vercel-forwarded-for`, or socket `remoteAddress`) hashed in memory with a daily rotating SHA-256 salt.
- Exports consistent `robots.txt`, Cloudflare WAF, Nginx `map`, and Really Simple Licensing (`license.xml`) rules with a safety warning if you accidentally block Googlebot.
- Runs under $0/mo on Cloudflare Workers + WAE + batched R2 gzip JSONL + Neon Postgres (forced RLS) + Better Auth (OAuth) + Upstash Redis, plus a non-crippled `docker-compose.yml` for self-hosting.

Open-core boundary:
- MIT: `packages/*` (`shared-types`, `bot-registry`, `verifier`, `policy`, `cli`, and `<150`-line fail-open `sdk-cloudflare`/`sdk-nextjs`/`sdk-node`) + static Astro marketing/docs site.
- AGPLv3: `apps/ingest-worker`, `apps/api`, `apps/dashboard`.
- Proprietary `ee/`: only SSO/SCIM, white-label CNAME portals, audit logs.

Repo, `/live` replay transparency baseline (500 mixed events, 5 R2 batches, 0 raw IP leaks), and 65/65 passing tests (incl. 11,000 `fast-check` property cases): https://aitrafficgravity.com/live/

Would appreciate feedback on the CIDR radix matcher, RSL export format, and our self-hosting compose setup.

---

### Product Hunt
- **Tagline:** `Open-source AI bot verification, attribution, and policy control`
- **Short Description:** `Verify OpenAI, Google, Anthropic, and Perplexity crawlers at the edge with official CIDR feeds and Ed25519 signatures. Block spoofed User-Agents, track cookieless AI referrals, and export matching robots.txt, WAF, Nginx, and RSL rules. Self-host free (AGPLv3) with MIT SDKs under 150 lines.`

---

### Reddit (`r/selfhosted`, `r/SEO`, `r/webdev`)
- **`r/selfhosted` angle:** Lead with `infra/docker-compose.yml` (Postgres 16 with forced RLS, Redis 7, non-root containers, loopback bindings), zero telemetry phone-home, zero raw IPs/cookies, and MIT client SDKs (`125`–`135` lines, fail-open `500 ms` timeout).
- **`r/SEO` angle:** Lead with separating genuine `OAI-SearchBot`/`Googlebot`/`PerplexityBot` traffic from spoofed scrapers, crawl-to-refer ratios, programmatic `/bots/<id>/` official CIDR guides, and preventing accidental Googlebot blocks when editing `robots.txt` or Cloudflare WAF rules.
- **`r/webdev` angle:** Lead with engineering proof: pre-compiled IPv4 radix tree + IPv6 128-bit prefix matcher, `11,000` `fast-check` property tests, `5` batched gzip JSONL R2 PUTs per `500` events (`0` raw IP leaks), and strict MIT / AGPLv3 / `ee/` boundary enforcement.

---

### X Launch Thread (5 posts)
1. Most "AI traffic" dashboards trust raw `User-Agent` headers. Anyone with `curl -A "GPTBot"` looks like OpenAI. We built **AI Traffic Gravity** — open-source, edge-native verification using official IP CIDR feeds + Ed25519 `Signature-Agent` checks.
2. Three MIT SDKs (`sdk-cloudflare` 125 LOC, `sdk-nextjs` 133 LOC, `sdk-node` 135 LOC): fail-open, `500 ms` abort timeout, scrub referer query strings, trust only platform edge headers (never raw `X-Forwarded-For`), hash IPs with a daily SHA-256 salt. Zero raw IPs stored.
3. One policy matrix generates matching `robots.txt`, Cloudflare WAF expressions, Nginx `map` blocks, and RSL `license.xml` — with an explicit warning if you accidentally block Googlebot.
4. Verified before launch: `65/65` tests across 18 suites (11,000 `fast-check` cases), 500-event replay into 5 batched R2 gzip files with 0 raw IP leaks, and deterministic CI checks blocking OSS → `ee/` and MIT → AGPLv3 imports.
5. Self-host the AGPLv3 engine free with Docker Compose, or run it on Cloudflare Workers + Pages + Neon + Upstash. Browse all 15 official crawler guides and the `/live` replay baseline at https://aitrafficgravity.com/live/
