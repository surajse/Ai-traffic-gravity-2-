# AI Traffic Gravity (`aitrafficgravity.com`)

Open-source, edge-native **AI Traffic Attribution, Verified Bot Observability & Agentic Policy Control Engine**.

Verify real AI crawlers at the edge with pre-compiled official IPv4/IPv6 CIDR radix trees and Web Bot Auth Ed25519 `Signature-Agent` headers, separate genuine crawlers from spoofed User-Agents, track cookieless AI referrals, and export consistent `robots.txt`, Cloudflare WAF, Nginx `map`, and Really Simple Licensing (`license.xml`) rules.

---

## Verified v0.1 Engineering Metrics

- **Test suites:** `65/65` passed across `18` `node:test` suites (including `11,000` `fast-check` property-based test cases)
- **Open-core boundary check:** `0` violations (`node scripts/check-oss-boundaries.mjs`)
- **MIT client SDK footprint:** `sdk-cloudflare` `125` lines · `sdk-nextjs` `133` lines · `sdk-node` `135` lines (each `< 150` lines, fail-open, `500 ms` abort timeout)
- **Edge ingestion replay (`npm run verify:e2e`):** `500` mixed events accepted · `250` verified bots · `100` spoofed UAs · `100` human AI referrals · `50` Dark AI candidates (`0.77` sample confidence) · `5` batched gzip JSONL R2 PUTs · **`0` raw IP leaks**
- **Tracked official AI crawlers:** `15` tokens across OpenAI, Google, Anthropic, Perplexity, Meta, Apple, Cohere, Mistral, ByteDance, and Common Crawl
- **Static marketing & SEO site:** `20` static HTML pages (`15` programmatic `/bots/<id>/` guides + `/live/` transparency baseline), `21` validated `JSON-LD` blocks

---

## Open-Core License Boundary

| Workspace Path | License | Contents |
| :--- | :--- | :--- |
| `packages/*` | **MIT** | `shared-types`, `bot-registry`, `verifier`, `policy`, `cli`, `sdk-cloudflare`, `sdk-nextjs`, `sdk-node` |
| `apps/marketing-site` | **MIT** | Static Astro + Starlight marketing site, programmatic `/bots/*` SEO guides, `/live` baseline, docs |
| `apps/ingest-worker`, `apps/api`, `apps/dashboard` | **AGPLv3** | Edge ingestion Worker (Hono + WAE + R2), control plane API (Neon + Better Auth + Upstash + Polar.sh), React + Vite + ECharts SPA |
| `ee/` | **Proprietary** | Enterprise SAML/OIDC SSO, SCIM, granular RBAC, white-label CNAME portals, audit logs, Ed25519 license validation |

`packages/*` and open-source `apps/*` never import from `ee/`. MIT packages and `apps/marketing-site` never import from AGPLv3 `apps/*`. Enforced deterministically by `scripts/check-oss-boundaries.mjs`.

---

## Architecture ($0/Month Production Stack)

- **Marketing & Docs (`aitrafficgravity.com`, `docs.aitrafficgravity.com`):** Static Astro + Starlight (`output: 'static'`) deployed manually via OpenSSH SFTP (`workflow_dispatch` + `known_hosts`) to Hostinger Business.
- **Dashboard SPA (`app.aitrafficgravity.com`):** React 19 + Vite + Tailwind CSS + Apache ECharts deployed to Cloudflare Pages (`wrangler.toml`, `_redirects`).
- **Edge Ingestion & Control Plane (`ingest.aitrafficgravity.com`, `api.aitrafficgravity.com`):** Cloudflare Workers (TypeScript + Hono), Workers Analytics Engine (`indexes: [site_id]`), batched compressed JSONL to Cloudflare R2.
- **Database, Auth, Cache & Billing:** Neon Postgres (Drizzle ORM + forced `org_id` Row-Level Security), Better Auth (GitHub & Google OAuth primary, email/password disabled), Upstash Redis REST (`300 s` TTL cache + Lua token-bucket limiter), Polar.sh Merchant of Record (`$0 / $29 / $99 / $249 / $999+` USD).

---

## Self-Hosting (Docker Compose)

Single-org self-hosting is completely open-source (AGPLv3) with zero feature crippling:

```bash
cp infra/.env.selfhost.example infra/.env
# Fill in Postgres, Redis, Better Auth, and daily salt secrets
docker compose -f infra/docker-compose.yml up -d
```

See `infra/.env.selfhost.example` for all backend variables. Root `.env.example` stays minimal (`GEMINI_API_KEY` and `APP_URL`) for the interactive Next.js preview workbench.

---

## Verification Commands

```bash
# Deterministic MIT / AGPLv3 / ee boundary check
node scripts/check-oss-boundaries.mjs

# End-to-end 500-event replay (R2 batching + zero raw IP verification)
npm run verify:e2e

# Static marketing site build & SEO/security verification
npx --yes tsx apps/marketing-site/scripts/build-static-verify.ts

# Production dashboard SPA build
npx vite build --config apps/dashboard/vite.config.ts

# Client SDK line budget check (must stay < 150 lines each)
wc -l packages/sdk-*/src/index.ts
```

---

## Launch & Operations

- Launch kit, Polar.sh checkout/webhook verification checklist, and production SHA-pinning cutover steps: [`docs/LAUNCH_KIT.md`](docs/LAUNCH_KIT.md)
- Release history: [`CHANGELOG.md`](CHANGELOG.md)
- Security & privacy posture: zero raw IP persistence, daily-salted SHA-256 hashing at the edge, trusted IP headers only (`CF-Connecting-IP`, `x-vercel-forwarded-for`, or socket `remoteAddress` — never raw `X-Forwarded-For`), strict SSRF guards on public audits.
