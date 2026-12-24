# AI Traffic Gravity (`aitrafficgravity.com`) — Final Master Build Blueprint
### Open-Source, Edge-Native AI Traffic Attribution, Verified Bot Observability & Agentic Control Engine
**Build Stack:** Google Antigravity 2.0 + Gemini Helium + Lauren Tan (`@poteto`) Agent Engineering Playbook  
**Date:** December 24, 2026 | **Deployment Target:** $0/mo Launch Stack + Hostinger Business (`aitrafficgravity.com`)  
**License Model:** AGPLv3 Core Server + MIT Client SDKs/CLI/Registry + Proprietary `/ee` Enterprise Modules

---

## 1. Executive Summary & Mission

**AI Traffic Gravity** is an open-source, edge-native platform that answers the defining question of the post-search web: *which AI bots are actually crawling my website, which ones are spoofed scrapers, which ones are sending real human buyers (including referrer-stripped "Dark AI" visits), and how much revenue does each AI engine generate?*

This final master document combines:
1. **Product Requirements Document (PRD)** — Personas, P0/P1/P2 requirements, privacy rules, and North Star KPIs.
2. **Technical Requirements Document (TRD)** — Monorepo layout, exact SQL/WAE schemas, API contracts, cryptographic bot verification, and security hardening.
3. **Full $0/mo Production Tech Stack & Hostinger Blueprint** — Zero premature cloud burn with exact MRR-triggered upgrades.
4. **Google Antigravity 2.0 + Gemini Helium Build Playbook** — Exact multi-agent setup, workspace config, JSON hooks, `/browser` verification, model routing (Neon + Helium + cross-model hostile judge), and task parallelization.
5. **Lauren Tan (`@poteto`) Prompt Engineering System** — Copy-paste verbatim prompts for every build phase, structured across her 5-Layer Inverse Pyramid of Trust.
6. **6-Week MVP Execution Plan & Post-MVP Roadmap (Months 2–24+)** — From first commit to a $1B Agentic Web Clearinghouse.
7. **Open-Core Licensing, Global Payments & India-to-USD MRR Mechanics** — Ready for immediate monetization via Polar.sh MoR.

---

## 2. Full Build Engine: Google Antigravity 2.0 + Gemini Helium + Lauren Tan Playbook

### 2.1 Why This Specific AI Build Stack Wins

| Component | Verified Role in Your Build | Key Specs / Capabilities (Dec 2026) |
| :--- | :--- | :--- |
| **Google Antigravity 2.0** | Multi-agent orchestration control plane (standalone desktop app + CLI + SDK) | Asynchronous background tasks, parallel isolated agents, **JSON hooks** to intercept/guard agent actions, explicit `/browser` slash command for live UI/Playwright verification, custom Markdown skills ([Antigravity 2.0 Blog](https://antigravity.google/blog/introducing-google-antigravity-2/)). |
| **Gemini Helium** | Primary high-speed coding & parallel subagent execution model | Launched Dec 18, 2026; **1M-token context**, **~244 output tokens/sec**, **$1.50/M input, $7.50/M output**, configurable thinking levels (`minimal` → `xhigh`). Built explicitly for parallel subagents, everyday software dev, and multi-step agentic coding ([DeepMind Model Card](https://deepmind.google/models/model-cards/gemini-helium/), [Emergent](https://emergent.sh/learn/gemini-helium-alternatives)). |
| **Gemini Neon** *(Planner)* | High-level architecture & open-ended planning companion | Google pairs **Gemini Neon** as the planner for hard, open-ended architecture while **Gemini Helium** executes parallel implementation steps ([Emergent](https://emergent.sh/learn/gemini-helium-alternatives)). |
| **Cross-Model Hostile Judge** *(e.g., Claude Sonnet 5.5)* | Lauren Tan's independent diff & security reviewer | Run in a **clean session from a different model family** to catch blind spots, terminal edge cases (63.9% vs. 60.0% on Terminal-Bench 4.1), and billing/security flaws before merging ([Emergent](https://emergent.sh/learn/gemini-helium-alternatives)). |

> **Critical Cost & Quality Guardrail for Gemini Helium:** Helium is fast and cheap per token, but at `xhigh` thinking it can emit very large output token counts (driving up per-task cost), and its non-hallucination rate without retrieval is lower than Gemini Hydrogen's (82% vs. 92% on AA-Omniscience). **Rule:** Use `minimal`/`low` thinking for boilerplate, formatting, and test scaffolding; reserve `high`/`xhigh` strictly for core algorithms (CIDR radix tree, Web Bot Auth crypto, Dark AI attribution); and **always ground Helium in real file reads, docs, and terminal output (`be empirical`)**.

### 2.2 Lauren Tan's Inverse Pyramid of Trust Applied to This Repo

Spend your engineering time at the **top** (deterministic code), not writing 500-line `AGENTS.md` essays:

| Layer | Certainty & Leverage | What You Build Once in `aitrafficgravity` |
| :--- | :--- | :--- |
| **1. Codebase & Architecture** | Highest | Turborepo boundaries where OSS packages **cannot** import `ee/` code; single Zod schema source of truth for events, APIs, and webhooks. |
| **2. Static Analysis, Types & Tests** | High | TypeScript `strict: true` + `noUncheckedIndexedAccess: true` + custom ESLint rules (whose error messages tell Helium the exact fix) + `fast-check` property tests on CIDR matching & billing state machines. |
| **3. Runtime & Formal Verification** | Load-bearing | One deterministic CLI harness (`pnpm verify:e2e`) + Antigravity `/browser` verification that boots Wrangler + Neon test branch + Vite Dashboard, replays 500 synthetic bot/spoof/referral requests, and proves exact SQL & UI counts. |
| **4. Minimal Prose (`AGENTS.md` / Skills)** | Low (Use sparingly) | Start **empty**! Add a rule only after correcting the same agent mistake twice—and first ask whether it can be a lint rule or Antigravity **JSON hook** instead. Run `/no-prose` audits periodically. |
| **5. Human Review (One-Way Doors)** | Last line | Sample artifacts (traces, screenshots, overnight decision logs). **Mandatory human approval** for: live Polar.sh webhook keys, Neon production migrations, npm publishes, public GitHub releases, and customer emails. |

### 2.3 Antigravity 2.0 JSON Hooks Config (`.antigravity/hooks.json`)

Place deterministic guardrails directly in Antigravity 2.0's JSON hooks so Helium agents **cannot** accidentally break one-way doors or leak secrets:

```json
{
  "hooks": [
    {
      "name": "block-one-way-door-commands",
      "event": "pre_command",
      "match": "(npm publish|wrangler deploy.*production|drizzle-kit push.*prod|git push.*--force|rm -rf /)",
      "action": "require_human_approval",
      "message": "One-way door detected. Review diff and empirical test output before approving."
    },
    {
      "name": "auto-typecheck-and-boundary-lint",
      "event": "post_edit",
      "match": "\\.(ts|tsx)$",
      "action": "run_command",
      "command": "pnpm turbo run typecheck lint --filter=...[HEAD^1]"
    },
    {
      "name": "enforce-ee-isolation",
      "event": "pre_commit",
      "action": "run_command",
      "command": "node scripts/check-oss-boundaries.mjs && pnpm test:unit"
    }
  ]
}
```

### 2.4 Copy-Ready Lauren Tan Prompts for Every Phase of Your Build

#### Prompt 1 — Start Empty & Align Intent (Run in Gemini Neon / Antigravity 2.0 Before Writing Code)
```text
restate in your own words what you think my goals are and what the problem i'm trying to solve is.

Context: I am building AI Traffic Gravity (aitrafficgravity.com) — an open-source (AGPLv3 core + MIT SDKs + proprietary /ee folder), edge-native AI Traffic Attribution, Verified Bot Observability & Agentic Control Engine running on a $0/month stack (Hostinger Business static site, Cloudflare Workers + Pages + WAE + R2, Neon Postgres, Better Auth, Upstash Redis, Polar.sh MoR).

Hold off on editing any files. After restating my goal, interview me one question at a time only if a critical architectural ambiguity blocks Week 1.
```

#### Prompt 2 — Domain Vocabulary Expansion (`/reframe` — Sharpens Spec Before Coding)
```text
/reframe
I want to build (1) cryptographic AI bot verification at the Cloudflare edge, (2) probabilistic "Dark AI" attribution joining server-side fetches to referrer-stripped human visits, and (3) idempotent Polar.sh subscription + usage-metering webhooks.

Do not write code yet. List 8 to 12 exact expert engineering terms from distributed systems, edge security, and billing state machines that govern these three problems (one-sentence definition each), name the primary standards/RFCs we should inspect, and rewrite my technical spec using those precise terms without expanding scope.
```

#### Prompt 3 — "A Little Delusional" Engineering Prompt (Pushes Helium Past Timid Patches)
```text
Redesign packages/verifier and apps/ingest-worker from first principles so that:
1. Total CPU time per ingested event on Cloudflare Workers stays strictly under 1.5 ms at the p99 (10 ms free-tier ceiling).
2. Illegal subscription state transitions and duplicate webhook credits are structurally unrepresentable in TypeScript + Postgres constraints.
3. Every bug or edge case in IP CIDR matching, X-Forwarded-For spoofing, and Signature-Agent verification is turned into a fast-check property test.

Do NOT apply minimal band-aids. Fix root causes.
```

#### Prompt 4 — Empirical Verification ("Prove It Works" — Append to Every Task in Antigravity 2.0)
```text
be empirical. apply prove it works.
Show me the real terminal output, measured Wrangler CPU ms per request, passing fast-check/Vitest logs, and use /browser to capture the real rendered dashboard at app.aitrafficgravity.com (local dev) displaying exact counts from our 500-event replay script — not just a build log or static assertion.
```

#### Prompt 5 — Environment Hardening (`/correct` — Whenever Helium Repeats a Mistake Twice)
```text
/correct
Agents keep importing files from ee/ inside packages/ or apps/dashboard/, and keep reading raw X-Forwarded-For instead of trusted edge IP headers.
Do NOT just add a sentence to AGENTS.md. Encode both rules deterministically as ESLint/AST checks whose error messages tell the agent the exact replacement import or helper to use. Confirm both checks fail on a synthetic violation before cleaning up.
```

#### Prompt 6 — Overnight Autonomous Loop (For Isolated Parallel Subagents in Antigravity 2.0)
```text
I am stepping away. Keep going autonomously on this isolated branch until `pnpm verify:e2e`, `pnpm turbo run typecheck lint test`, and the /browser dashboard smoke check ALL pass with zero regressions.
Do not stop to ask minor questions — prefer clean, typed root-cause fixes inside the MVP scope.
Hard boundaries (do NOT execute): no live deploys, no production DB migrations, no npm publishes, no Polar live keys.
Keep an auditable `DECISION_LOG.md` noting every non-obvious trade-off, failed attempt, and proof command I can inspect in the morning.
```

#### Prompt 7 — Hostile Cross-Model Audit (Paste Diff into a Clean Session of a Different Model Family)
```text
Assume this diff/PR from AI Traffic Gravity contains subtle security, multi-tenancy, billing, or edge-performance flaws. Act as a hostile principal security engineer and judge only the diff and built output.
Hunt specifically for:
1. SSRF risks in the public /v1/public/audit endpoint.
2. Cross-tenant data leaks (missing org_id / RLS scope).
3. Polar.sh webhook replay/race conditions or wrong quota resets.
4. Raw PII / unhashed IP storage violating GDPR/DPDP.
5. Uncaught exceptions in MIT SDKs that could crash a customer's production site.
List concrete defects with exact line references, severity, and a failing test case for each.
```

#### Prompt 8 — Text Debt Cleanup (`/no-prose` Audit — Run Monthly)
```text
Audit all unstructured agent-facing text in this repo (AGENTS.md, skills, markdown rules, redundant comments) and replace as much of it as possible with executable types, lints, and tests.
Classify every claim into: (1) restates code/types → delete, (2) mechanically enforceable → convert to lint/test then delete prose, (3) irreducible judgment call → keep concisely. Run a clean comparison on 1–2 real tasks before keeping extra prose.
```

---

## 3. Product Requirements Document (PRD)

### 3.1 Product Vision & Positioning
* **Name:** AI Traffic Gravity (`aitrafficgravity.com`)
* **One-Line Pitch:** Open-source, edge-native AI bot observability, verified referral attribution, and agentic control plane.
* **Core Promise:** Know *who* is crawling you (verified vs. spoofed), *which* AI engine sends real humans & revenue (including referrer-stripped Dark AI), and *control* every bot at the edge—in under 5 minutes.

### 3.2 Target Personas
1. **Indie SaaS Founder / Developer ("Alex"):** Ships on Next.js/Cloudflare, hates $250–$500/mo closed black-box GEO tools, trusts transparent MIT/AGPLv3 code on GitHub.
2. **B2B Growth / Technical SEO Lead ("Priya"):** Needs board-level ROI proving ChatGPT/Claude/Perplexity drive real pipeline and revenue, plus exact URL fixes for blocked/broken pages.
3. **SEO / GEO Agency Owner ("Marcus"):** Manages 15–50 client sites; wants one white-label dashboard proving AI traffic ROI and justifying monthly retainers.

### 3.3 Functional Requirements

| ID | Priority | Feature | Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **FR-01** | P0 (MVP) | **Zero-Signup Instant AI Gravity Audit** | Public endpoint checks `robots.txt`, `llms.txt`, RSL `license.xml`, JSON-LD, HTTP status, and SSR HTML text ratio; returns 0–100 score in `<1.5s` with SSRF protection. |
| **FR-02** | P0 (MVP) | **Multi-Platform MIT Edge SDKs & CLI** | Drop-in `@aitrafficgravity/cloudflare`, `@aitrafficgravity/nextjs`, `@aitrafficgravity/node`, Nginx log shipper, and `npx aitrafficgravity audit <url>`. Strict `try/catch` + 500ms timeout; zero impact on human TTFB. |
| **FR-03** | P0 (MVP) | **Cryptographic & IP/ASN Bot Verifier** | Classifies OpenAI, Anthropic, Perplexity, Google, Meta, ByteDance, Apple, Cohere, Mistral into `Training`, `Retrieval`, `User-Fetch`, or `Spoofed`, verifying official CIDRs, ASN, and `Signature-Agent` (Web Bot Auth). |
| **FR-04** | P0 (MVP) | **Real AI Referral & Crawl-to-Refer Dashboard** | Tracks human visits from ChatGPT, Perplexity, Claude, Gemini, Copilot, Meta AI; computes live Crawl-to-Refer ratio per engine & per URL. |
| **FR-05** | P0 (MVP) | **Silent Leak & Broken-Retrieval Diagnostics** | Flags high-value URLs crawled by retrieval bots returning `403`, `429`, `5xx`, or empty client-side JS shells. |
| **FR-06** | P0 (MVP) | **1-Click Policy & RSL Rule Studio** | Interactive allow/block/rate-limit toggles exporting validated `robots.txt`, Cloudflare WAF expressions, Nginx `map` configs, and RSL `license.xml`. |
| **FR-07** | P0 (MVP) | **Auth, Self-Host Docker & Polar.sh Billing** | Better Auth (GitHub/Google OAuth), `docker compose up` self-host bundle, and Polar.sh Pro ($29) / Growth ($99) / Agency ($249) subscriptions + metered overages. |
| **FR-08** | P1 (Post-MVP) | **Dark AI Probabilistic Attribution** | Matches server-side `ChatGPT-User` / `Perplexity-User` fetches with referrer-stripped human arrivals on identical URLs inside a configurable 1–15 min window with transparent confidence score. |
| **FR-09** | P1 (Post-MVP) | **Revenue Attribution Webhooks** | Stripe, Polar, Paddle, and Shopify webhooks computing **AI-Attributed MRR** and **Revenue per 1,000 AI Crawls**. |
| **FR-10** | P1 (Post-MVP) | **Edge Markdown Serving (Open-Source AXP)** | Serves token-optimized clean Markdown + JSON-LD to verified retrieval bots while keeping rich interactive HTML for humans. |
| **FR-11** | P1 (Post-MVP) | **Metered & BYOK Citation Probes** | Scheduled multi-model prompt checks (Gemini Batch API, OpenAI, Claude, Perplexity) correlated with live server-side crawl logs. |
| **FR-12** | P2 (Scale `/ee`) | **Agency White-Label Workspaces** | Custom CNAME domains, removed branding, client read-only portals, automated monthly PDF executive ROI reports. |
| **FR-13** | P2 (Scale `/ee`) | **Enterprise Governance & Air-Gapped Keys** | SAML/OIDC SSO, SCIM, RBAC, immutable audit logs, Ed25519 offline license keys, BigQuery/Snowflake/ClickHouse sinks. |
| **FR-14** | P2 (Scale) | **MCP Server & Auto-Remediation GitHub App** | Query live telemetry inside Claude/Cursor/Antigravity and auto-open PRs fixing missing JSON-LD, SSR gaps, and `robots.txt` leaks. |
| **FR-15** | P3 (Moonshot) | **RSL Pay-Per-Crawl Clearinghouse** | Cryptographic HTTP `crawler-exact-price` monetization gateway + global anonymized **AI Gravity Index** benchmark API. |

### 3.4 Non-Functional Requirements & Privacy
* **Edge Performance:** `<1.5 ms` p99 CPU overhead on Cloudflare Workers; non-blocking `ctx.waitUntil()`.
* **Privacy (GDPR / India DPDP Ready):** Zero cookies; zero raw IP storage (salted daily-rotating SHA-256 hash discarded after verification).
* **Reliability:** SDK fails open (never breaks customer origin); Postgres RLS + mandatory `org_id` scoping for strict multi-tenant isolation.
* **North Star Metrics:** Verified Active Edge Domains (≥100 events/wk), Free-to-Paid Conversion (target ≥4%), Gross Margin (target ≥80%), Net Dollar Retention (target ≥115%).

---

## 4. Technical Requirements Document (TRD)

### 4.1 Full $0/Month Production Tech Stack & Hostinger Split

| Layer | Technology / Service | Free-Tier Quota (Dec 2026) | Commercial Use? | Upgrade Trigger |
| :--- | :--- | :--- | :--- | :--- |
| **Marketing, Blog & Docs** | **Hostinger Business** (Astro + Starlight static) | 50 GB NVMe, unlimited BW, SSL, CDN, email | Yes | Already owned |
| **SaaS Dashboard SPA** | **Cloudflare Pages** (React 19 + Vite + Tailwind) | Unlimited static BW, 500 builds/mo | **Yes** *(avoid Vercel Hobby ToS ban)* | CF Pro $20/mo only past 500 builds |
| **Edge Ingestion & API** | **Cloudflare Workers** (TypeScript + Hono) | 100K req/day, 10 ms CPU/req, 128 MB RAM | **Yes** | **Workers Paid $5/mo** (10M req, 30s CPU) |
| **Hot Event Analytics** | **Cloudflare Workers Analytics Engine (WAE)** | 100K pts/day, 10K SQL reads/day, 3-mo ret. | **Yes** | Included in Workers Paid ($5/mo) |
| **Cold Data Lake** | **Cloudflare R2** (Parquet / JSONL + DuckDB) | 10 GB storage, 1M Class A writes/mo, **$0 egress** | **Yes** | $0.015–$0.0185/GB-mo |
| **Transactional DB** | **Neon Postgres Free** (Drizzle ORM + RLS) | 1 GB storage, 100 CU-hrs/mo, scales to 0 (no delete!) | **Yes** | Neon Launch PayG (~$15–$25/mo) |
| **Auth** | **Better Auth** (MIT, self-hosted / Neon) | Unlimited users, OAuth, orgs, 2FA, plugins | **Yes** | $0 forever |
| **Cache & Rate Limit** | **Upstash Redis Free** | 250 MB, 500K cmds/mo, 10 GB BW | **Yes** | Fixed $10/mo or PayG |
| **Cron, CI & Batch Jobs** | **Public GitHub Actions** + Upstash QStash | **Unlimited free minutes** (public repo!) + 1K QStash/day | **Yes** | $0 while public |
| **Transactional Email** | **Resend Free** | 3,000/mo, **100/day hard cap** (use OAuth primary!) | **Yes** | Resend Pro $20/mo |
| **Payments & MoR** | **Polar.sh** (+ Razorpay MoneySaver for $5K+ wires) | $0/mo fixed; 5% + $0.50 (+1.5% intl); INR payouts | **Yes** | Polar Pro $20/mo at ~$1,379/mo |

### 4.2 Open-Core Monorepo Blueprint (Turborepo + pnpm)

```text
aitrafficgravity/
├── .antigravity/
│   └── hooks.json                # Deterministic pre_command / post_edit / pre_commit guards
├── packages/
│   ├── shared-types/             # MIT: Zod schemas (events, API responses, billing states)
│   ├── bot-registry/             # MIT: Daily auto-synced AI bot CIDRs, ASNs, UAs, intents
│   ├── verifier/                 # MIT: Pre-compiled CIDR radix tree + Web Crypto Signature-Agent
│   ├── sdk-cloudflare/           # MIT: Zero-dep Cloudflare Worker middleware (<150 lines)
│   ├── sdk-nextjs/               # MIT: Next.js / Edge middleware wrapper
│   ├── sdk-node/                 # MIT: Express / Fastify / Hono middleware
│   └── cli/                      # MIT: `npx aitrafficgravity audit <url>`
├── apps/
│   ├── ingest-worker/            # AGPLv3: Hono CF Worker -> WAE + batched R2 Parquet writer
│   ├── api/                      # AGPLv3: Control plane (sites, rules, Polar webhooks, audit, SQL proxy)
│   ├── dashboard/                # AGPLv3: React + Vite + ECharts (White Light default + Dark toggle)
│   └── marketing-site/           # MIT: Astro + Starlight SEO site (deploys to Hostinger Business)
├── ee/                           # PROPRIETARY: SAML SSO, SCIM, RBAC, White-Label Agency, Ed25519 keys
├── scripts/
│   ├── check-oss-boundaries.mjs  # Hard block against OSS -> /ee imports
│   └── verify-e2e.ts             # Empirical 500-event replay + SQL/Playwright verifier
├── infra/
│   └── docker-compose.yml        # One-command self-hosting
├── .github/workflows/            # Daily bot CIDR sync, CI, npm provenance, Hostinger SFTP deploy
├── LICENSE                       # AGPLv3 (root) + MIT per-package LICENSE + ee/LICENSE
├── TRADEMARK.md                  # Brand & domain protection
└── DECISION_LOG.md               # Audited overnight agent decision log
```

### 4.3 Database & Telemetry Schemas

**Neon Postgres (`Drizzle ORM` — strict RLS by `org_id`):**
```sql
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free','pro','growth','agency','enterprise')),
  polar_customer_id TEXT UNIQUE,
  polar_subscription_id TEXT UNIQUE,
  monthly_event_quota BIGINT NOT NULL DEFAULT 50000,
  probe_credits_remaining INT NOT NULL DEFAULT 0,
  grace_period_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  domain TEXT NOT NULL,
  ingest_key_hash TEXT UNIQUE NOT NULL, -- SHA-256 of grv_live_...
  dark_ai_window_sec INT NOT NULL DEFAULT 600,
  markdown_edge_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, domain)
);

CREATE TABLE webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  external_event_id TEXT UNIQUE NOT NULL, -- Hard idempotency lock
  payload_hash TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE revenue_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  provider TEXT NOT NULL, -- 'stripe' | 'polar' | 'paddle' | 'shopify'
  external_event_id TEXT UNIQUE NOT NULL,
  amount_cents BIGINT NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  attributed_engine TEXT, -- 'chatgpt' | 'perplexity' | 'claude' | 'gemini' | 'dark_ai'
  attribution_confidence REAL CHECK (attribution_confidence BETWEEN 0 AND 1),
  landing_path TEXT,
  occurred_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE daily_site_rollups (
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  engine TEXT NOT NULL,
  verified_crawls BIGINT NOT NULL DEFAULT 0,
  spoofed_crawls BIGINT NOT NULL DEFAULT 0,
  human_referrals BIGINT NOT NULL DEFAULT 0,
  dark_ai_estimated BIGINT NOT NULL DEFAULT 0,
  attributed_revenue_cents BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (site_id, day, engine)
);
```

**Cloudflare Workers Analytics Engine (`env.GRAVITY_AE.writeDataPoint`):**
* `indexes`: `[site_id]`
* `blobs`: `[event_type, bot_operator, bot_name, bot_intent, verification_status, referral_engine, path, http_method, country, content_type]`
* `doubles`: `[http_status, response_bytes, origin_latency_ms, is_spoofed, is_human_referral, sampling_weight]`

### 4.4 Core API Surface
* `POST https://ingest.aitrafficgravity.com/v1/ingest` — Batched (1–50 events, ≤32 KB), authenticated via `X-Gravity-Key`, returns `202 Accepted` in `<1.5 ms` CPU.
* `GET https://api.aitrafficgravity.com/v1/public/audit?url=https://example.com` — SSRF-hardened zero-signup AI Gravity Audit returning 0–100 score + checks JSON.
* `GET https://api.aitrafficgravity.com/v1/sites/:siteId/metrics?range=30d` — Upstash-cached (300s TTL) analytics summary & Crawl-to-Refer leaderboard.
* `POST https://api.aitrafficgravity.com/v1/sites/:siteId/policy/export` — Generates validated `robots.txt`, Cloudflare WAF expression, Nginx config, and RSL `license.xml`.
* `POST https://api.aitrafficgravity.com/v1/webhooks/polar` — HMAC-verified, idempotent billing & quota state machine handler.

---

## 5. End-to-End Architecture Flow

```mermaid
flowchart TB
    subgraph Visitor["Traffic Sources"]
        BOT["Verified AI Bots & Spoofers"]
        HUM["Human Buyers (ChatGPT / Perplexity / Dark AI)"]
    end

    subgraph Customer["Customer Website (MIT SDK)"]
        SDK["Cloudflare / Next.js / Express Middleware (<1.5ms async)"]
    end

    subgraph Hostinger["Hostinger Business (aitrafficgravity.com)"]
        MKT["White Minimalist Astro Site + Instant Audit + /bots/* SEO"]
        DOC["Starlight Docs + Founder Email"]
    end

    subgraph Edge["Cloudflare Free -> $5/mo Paid"]
        ING["Ingest Worker (HMAC/Key/Domain + Verifier)"]
        WAE["Workers Analytics Engine (90d Hot SQL)"]
        R2["R2 Cold Parquet Lake ($0 Egress)"]
        APP["Dashboard SPA (Cloudflare Pages: app.*)"]
    end

    subgraph Core["Control Plane & Automation ($0/mo)"]
        NEON["Neon Postgres (RLS + Better Auth + Rollups)"]
        REDIS["Upstash Redis (Cache & Rate Limit)"]
        GHA["Public GitHub Actions (CIDR Sync, DuckDB, CI)"]
        POL["Polar.sh MoR (USD Checkout -> INR Payout)"]
    end

    BOT & HUM --> SDK
    SDK -->|"Async ctx.waitUntil POST"| ING
    ING --> WAE & R2
    MKT -->|"Public Audit API"| ING
    APP --> REDIS --> WAE
    APP --> NEON
    POL -->|"Signed Webhooks"| NEON
    GHA -->|"Daily Official IP JSON"| ING
    GHA -->|"Nightly Parquet Compaction"| NEON
```

---

## 6. 6-Week Solo MVP Plan (Orchestrated in Antigravity 2.0)

Use **parallel isolated agents** in Antigravity 2.0 powered by **Gemini Helium** (with **Gemini Neon** for weekly planning and a separate model family for hostile diff review):

| Week | Track A (Agent 1 — Helium) | Track B (Agent 2 — Helium) | Empirical Exit Gate (Required Before Moving On) |
| :--- | :--- | :--- | :--- |
| **Week 1** | Init Turborepo, `LICENSE` (AGPLv3 + MIT + `/ee`), `.antigravity/hooks.json`, `packages/shared-types` | `packages/bot-registry` + daily GH Action CIDR sync + `packages/verifier` (radix tree + Web Crypto `Signature-Agent`) | `fast-check` passes 10,000 generated IP/spoof cases; boundary check blocks synthetic `ee/` import. |
| **Week 2** | `apps/ingest-worker` (Hono, WAE writer, R2 batch flush, rate limiter) | `apps/api` public SSRF-hardened `/v1/public/audit` endpoint + `packages/cli` | Load replay proves `<1.5 ms` p99 CPU; SSRF test rejects `127.0.0.1` & `169.254.169.254`. |
| **Week 3** | Neon Postgres Drizzle schema + RLS + Better Auth (GitHub/Google OAuth) | Polar.sh webhook state machine + idempotency + `infra/docker-compose.yml` | Duplicate/out-of-order webhook replay causes zero double-credits; Docker boots cleanly from scratch. |
| **Week 4** | `apps/dashboard` (White Light default + Dark toggle): KPIs, Bot Inspector, Crawl-to-Refer chart | Policy & RSL Studio (`robots.txt`, Cloudflare WAF, Nginx, `license.xml` generator) | Antigravity `/browser` + `pnpm verify:e2e` matches exact 500-event replay counts on rendered UI. |
| **Week 5** | Publish MIT SDKs (`cloudflare`, `nextjs`, `node`) & `cli` to npm with provenance | Build white minimalist Astro site + Starlight docs + Instant Audit + `/bots/*` SEO pages on **Hostinger Business** | Lighthouse 99–100 on `aitrafficgravity.com`; live 1-command install tested on a real staging domain. |
| **Week 6** | Hostile cross-model security review + fix pass + `DECISION_LOG.md` audit | 90-sec demo video, live public dogfood page (`/live`), launch on Show HN, Product Hunt, Reddit, X | Zero critical/high defects; Polar.sh live checkout + INR payout test verified. |

---

## 7. Post-MVP Roadmap: Scaling from $1K MRR to $1B+ Category Leader

### Phase 2 (Months 2–4): Closed-Loop Revenue & Dark AI ($1K → $10K MRR)
* **Dark AI Attribution Engine:** Correlate server-side user-triggered retrieval fetches with unattributed human arrivals inside a URL-specificity-weighted time window.
* **Native Revenue Webhooks:** Stripe, Polar, Paddle, and Shopify connectors delivering **AI-Attributed MRR** and **Revenue per 1,000 Crawls**.
* **Open-Source Edge Markdown Serving (AXP):** Toggleable middleware serving crisp token-optimized Markdown + JSON-LD to verified retrieval bots.
* **Metered & BYOK Citation Probes:** Gemini Batch API (50% off) + OpenRouter/Claude prompt checks correlated against real crawl logs.
* **Viral Growth Loops:** Embeddable live *"AI Gravity Verified"* SVG footer badges + free Pro tier for verified open-source repos.

### Phase 3 (Months 5–12): Agencies, Enterprise `/ee` & Agentic Automation ($10K → $100K+ MRR)
* **Agency White-Label Suite (`/ee` — $249/mo):** Custom CNAME domains, removed branding, 25+ client workspaces, automated branded monthly PDF ROI reports.
* **Enterprise Self-Hosted `/ee` ($999–$2,499/mo annual):** SAML/OIDC SSO, SCIM, granular RBAC, immutable audit logs, air-gapped Ed25519 license keys, ClickHouse/BigQuery/Snowflake sinks.
* **Official MCP Server + Auto-Remediation GitHub App:** Query live AI traffic inside Claude/Cursor/Antigravity 2.0 and auto-open PRs fixing broken JSON-LD, SSR hydration gaps, and `robots.txt` misconfigurations.

### Phase 4 (Months 12–24+): The Agentic Web Clearinghouse ($1B+ Trajectory)
* **RSL + Web Bot Auth Pay-Per-Crawl Gateway:** Turn AI Traffic Gravity from an analytics cost center into a **revenue engine** by letting SaaS docs and publishers charge verified AI training/RAG crawlers via cryptographic HTTP payment headers (`crawler-exact-price`).
* **AI Gravity Global Benchmark Index:** High-margin B2B data API exposing anonymized industry Crawl-to-Refer ratios, citation volatility, and spoofer threat intelligence feeds.

---

## 8. Monetization, Pricing & Global MRR Operations (India → USD)

| Tier | Price (USD) | Quotas | Core Value |
| :--- | :--- | :--- | :--- |
| **OSS Self-Hosted** | **$0** | Bring your own infra | AGPLv3 server + MIT SDKs + full Docker deployment |
| **Cloud Free** | **$0/mo** | 1 site, 50K events/mo, 30-day ret. | Zero-ops onboarding, verified bot feed, BYOK probes |
| **Cloud Pro** | **$29/mo** *(or $290/yr)* | 3 sites, 500K events/mo, 1-yr ret., 300 probes | Dark AI, revenue webhooks, alerts, Edge Markdown |
| **Cloud Growth** | **$99/mo** | 10 sites, 3M events/mo, 2-yr ret., 1,500 probes | API/MCP, team RBAC, auto-PR bot, $6/1M overage |
| **Agency White-Label** | **$249/mo** | 25 client workspaces, 10M events/mo | Custom CNAME domain, zero branding, PDF client reports |
| **Enterprise `/ee`** | **$999+/mo** *(annual)* | Custom volume / air-gapped key | SAML SSO/SCIM, audit logs, SLA, warehouse sinks |

* **Payment Stack (Zero US LLC Needed at Launch):** **Polar.sh** handles global checkout, VAT/sales tax as Merchant of Record, metered overages, and `/ee` license keys—paying directly to your Indian bank account in **INR via Stripe Connect Express** (Starter: $0/mo, 5% + $0.50 + 1.5% non-US; switch to Polar Pro $20/mo at ~$1,379/mo volume). Route large annual enterprise bank wires ($5K+) via **Razorpay MoneySaver** or **Skydo** to save ~4–5%.
* **Compliance Checklist Before First Payout:** Consult an Indian CA for GST **LUT (Letter of Undertaking)** zero-rated export invoicing, e-FIRA archival, and purpose codes.

---

## 9. First 48-Hour Launch Action Checklist

1. **Create public GitHub repo** `aitrafficgravity/aitrafficgravity` with AGPLv3 root `LICENSE`, MIT per-package licenses, `TRADEMARK.md`, CLA bot, and `.antigravity/hooks.json`.
2. **Open Google Antigravity 2.0**, run **Prompt 1** in Gemini Neon to confirm the Week 1 plan, then dispatch **2 parallel Gemini Helium agents** for `packages/verifier` + `packages/bot-registry`.
3. **Connect `aitrafficgravity.com` DNS to Cloudflare Free** (pointing `@`/`www` to Hostinger Business, `app` to Cloudflare Pages, `api`/`ingest` to Cloudflare Workers).
4. **Ship the white minimalist Astro coming-soon + Instant Audit page** to Hostinger Business within 48 hours and start collecting early developer waitlists and GitHub stars.
