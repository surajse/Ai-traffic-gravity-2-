# AI Traffic Gravity (`aitrafficgravity.com`) — Billion-Dollar Open-Core Startup Blueprint

**Prepared:** December 24, 2026  
**Founder Profile:** Computer Scientist, Vibe Coder & Indie Entrepreneur  
**Owned Assets:** `aitrafficgravity.com` + Hostinger Business Web Hosting Plan  
**Distribution Model:** Public GitHub Open-Source Repository + Commercial Cloud SaaS (Open-Core)

---

## 1. Executive Thesis: What You Should Build (and Why It Can Reach $1B+)

### The Verdict: Build the "PostHog + Cloudflare" of the Agentic Web

Do **not** build another synthetic prompt-tracking dashboard (the crowded Generative Engine Optimization / GEO category). Prompt trackers pay high LLM API bills to sample noisy, non-deterministic answers, lack a durable moat, and are already consolidating rapidly—AthenaHQ was acquired by BloomReach in November 2026, and Otterly.AI was acquired by team.blue in December 2026.

Instead, build **AI Traffic Gravity** as an **open-source, edge-native AI Traffic Attribution, Verified Bot Observability & Agentic Control Engine**.

In one 5-minute edge install (Cloudflare Worker, Vercel Middleware, Nginx/Caddy log shipper, or Next.js/FastAPI plugin), `aitrafficgravity.com` solves the single biggest blind spot on the modern web: **connecting verified AI crawler hits to real human AI referrals, "Dark AI" visits, and actual revenue—then letting teams govern, optimize, and monetize that traffic at the edge.**

### Why This Wedge Wins Over Prompt Trackers

| Strategic Dimension | Commodity GEO Prompt Trackers | AI Traffic Gravity (Open-Core Edge Telemetry) |
| :--- | :--- | :--- |
| **Data Source** | Synthetic prompt scraping (high variance; ~271 reruns needed per prompt for statistical certainty) | **100% deterministic first-party edge & server telemetry** (zero hallucination) |
| **COGS & Gross Margin** | High LLM API burn per customer (50–70% margin ceiling; flat plans lose money on power users) | **85%+ SaaS gross margin** on ingestion & analytics; optional metered/BYOK LLM probes |
| **Moat & Switching Cost** | Low—users export CSVs and churn to cheaper trackers | **High**—embedded in production edge/middleware, historical crawl-to-revenue graph, WAF/RSL policies |
| **Distribution Engine** | Paid ads, outbound sales, SEO content | **Developer-led GitHub adoption** (stars, self-hosting, PRs, Word-of-Mouth like PostHog & Plausible) |
| **Billion-Dollar Expansion** | Capped at marketing analytics budget | Expands from **Analytics → Edge Optimization (AXP) → Agentic Licensing/Pay-Per-Crawl Clearinghouse** |

### Why Your Background (CS + Vibe Coder + Entrepreneur) Is an Unfair Advantage

As a computer scientist who vibe-codes with AI agents, you can apply Lauren Tan's **Inverse Pyramid of Trust** (strict TypeScript/Rust types, custom lint rules, property-based tests on ingestion/billing state machines, and deterministic CLI verification) to ship production-grade edge infrastructure 10x faster than legacy teams—without accumulating AI slop.

---

## 2. Deep Market & Competitor Analysis (December 2026)

### 2.1 Market Size, Traffic Shift & Agentic Standards

* **Category Valuation & Growth:** The Generative Engine Optimization (GEO) market is estimated at **$1,089.3M in 2026** (US: $365.4M) and projected to reach **$17,148.6M by 2034** at a **40.6% CAGR** ([Dimension Market Research, Feb 2026](https://dimensionmarketresearch.com/report/generative-engine-optimization-geo-market/)).
* **Mega-Rounds & M&A Validation (2026):**
  * **Profound** raised a $96M Series C at $1B valuation ([GlobeNewswire, Feb 2026](https://www.globenewswire.com/news-release/2026/02/24/3243475/0/en/profound-raises-series-c-at-1b-valuation-to-lead-a-new-category-of-marketing.html)) and a **$180M Series D at $1.8B valuation** ([GlobeNewswire, Sep 2026](https://www.globenewswire.com/news-release/2026/09/15/3362180/0/en/profound-raises-180m-series-d-at-1-8b-valuation-to-build-the-ai-platform-for-marketing-teams.html)).
  * **AthenaHQ** was acquired by BloomReach on Nov 16, 2026 ([Tracxn](https://tracxn.com/d/companies/athenahq/__0bZUAC0HKUkiwiE9QB5Jas2S-iWjWMIJ9nfNjiaDKuM)), and **Otterly.AI** was acquired by team.blue on Dec 17, 2026 ([Tracxn](https://tracxn.com/d/companies/otterlyai/__wEAJgSfWCyGM1xLopj3P9dGEGBQQznPce8YfS0ZrUPI)).
* **Exploding AI Referral Volume & Session Value:**
  * AI referrals grew from **0.02% of website visits in 2024** to **1.18% in November 2026** (~1 in 85 visits), up **263% YoY**; the organic-to-AI visit ratio compressed from **143:1 in Jan 2026 to 32:1 in Nov 2026** ([SE Ranking, Dec 2026](https://seranking.com/blog/ai-traffic-research-study/)).
  * On the broad web (Nov 2026), ChatGPT drove **95.66%** of AI referrals, followed by Gemini (3.29%), Perplexity (0.64%), and Claude (0.22%) ([SE Ranking](https://seranking.com/blog/ai-traffic-research-study/)). In B2B panels (Mar–Apr 2026), **Claude (18.5%)** and **Perplexity (7.3%)** punch far above their visit share alongside ChatGPT (62.6%) and Gemini (10.6%) ([Goodie AI, May 2026](https://higoodie.com/blog/ai-search-traffic-report-2026/)).
  * Average AI referral sessions last **9m 19s vs. 5m 33s** for organic search ([GEOboom / SE Ranking, Nov 2026](https://www.geoboom.io/blog/ai-referral-traffic-statistics)), while Google AI Overviews cut traditional search click-through rates nearly in half (8% vs. 15% without AI summaries; [New Market Pitch / Pew](https://newmarketpitch.com/blogs/news/agentic-ai-agent-traffic-internet)).
* **AI Crawler Explosion & The "Dark AI" Crisis:**
  * AI bot request volume rose **82.3% (Jul 2025–Jun 2026)** to **1.7% of all analyzed web traffic** (29.02B requests in H1 2026; Meta 46.3%, OpenAI 34.6%, Huawei 5.3%) ([DataDome H1 2026](https://datadome.co/resources/bot-and-agent-security-report/ai-traffic-trends/)).
  * **Crawl-to-Refer Ratios (Cloudflare Radar, Oct 2026):** PerplexityBot **4,049:1**, OpenAI GPTBot **782:1** (spiking from 340:1 in Sep 2026 partly because ChatGPT links stopped passing `Referer` headers), Anthropic ClaudeBot **484:1**, vs. Google **3.8–4.7:1** ([SEOMator / Cloudflare Radar](https://seomator.com/blog/crawl-to-refer-ratio-ai-crawlers-llm-bots); [Blocksize AI](https://ai.blocksize.hr/blog/en/ai-crawlers-bot-traffic-crawl-to-refer-2026.html)).
  * **Spoofing & Security:** AI agent spoofing surged **45% (Feb–Jul 2026)** and login-endpoint targeting by AI agents jumped **735.8%** ([DataDome H1 2026](https://datadome.co/resources/bot-and-agent-security-report/ai-traffic-trends/)).
* **Emerging Agentic Web Standards:**
  * **`llms.txt`:** Adopted on ~10% of surveyed domains, but **0% verified consumption by major AI labs** as of mid-2026 ([Ranqo, May 2026](https://ranqo.ai/blog/ai-crawler-control-robots-llms-txt)).
  * **MCP (Model Context Protocol):** 97M+ monthly SDK downloads and 10,000+ public servers, yet **86% run locally** and 24–25% lack authentication ([Practical DevSecOps, Jun 2026](https://www.practical-devsecops.com/mcp-security-statistics-2026-report/)).
  * **RSL (Really Simple Licensing):** Open `robots.txt` + `license.xml` standard backed by Reddit, Yahoo, and Medium ([RSL Standard](https://rslstandard.org/)), though major AI labs have not yet committed to mandatory enforcement.
  * **Web Bot Auth:** Cloudflare's Pay Per Crawl uses cryptographic `Signature-Agent` headers and `crawler-exact-price` / `crawler-max-price` HTTP headers ([Cloudflare Changelog, Apr 2026](https://developers.cloudflare.com/changelog/product/ai-crawl-control/)).

### 2.2 Competitor Matrix (12 Verified Players)

| Competitor | Category | Core Value Prop | Target | Verified 2026 Pricing | Funding / Scale | Model / License | Key Weaknesses & Gaps |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **[Profound](https://www.tryprofound.com/pricing)** | GEO & AI Marketer | Brand visibility across 10–11 engines, Agent Analytics, Ads Studio, content agents | Enterprise / Agency | Brands: **Custom Enterprise only** (retired $399/$499 tiers Sep 2026). Agency: $99/mo + $399/client | **$335M total** ($180M Series D at **$1.8B val**, Sep 2026) | Proprietary | Priced out of SMB/devs; opaque credit burn; prompt-sampling directional noise |
| **[Peec AI](https://peec.ai/ai-instructions)** | GEO Visibility | Clean AI search tracking, MCP access, Peec Agent, agency pitch workspaces | SMB / Agency / Enterprise | Starter $95/mo (50 prompts, 3 models); Pro $245/mo; Advanced $495/mo; Agency $245–$1,195/mo | $29.1M–$40M raised; **100+ staff, $20M+ ARR** | Proprietary | 3-model base cap creates add-on creep; **Claude locked to $795+/mo**; no server bot attribution |
| **[Otterly.ai](https://otterly.ai/pricing)** | GEO & Agent Analytics | Prompt tracking, citation audits, MCP/API, server-log Agent Analytics add-on | SMB / Agency | Lite $29/mo (no Agent Analytics); Standard $189/mo (15M events); Premium $489/mo | Bootstrapped; 19 staff; **Acquired by team.blue (Dec 2026)** | Proprietary | Lite omits server analytics; relies on synthetic prompts for visibility scores |
| **[Scrunch AI](https://scrunch.com/pricing/)** | GEO & Agent Infra | AI visibility + Agent Traffic + **AXP (Agent Pages)** serving structured pages to bots | Enterprise / Agency | Core **$250/mo** (1 domain); Agency Core $500/mo; Enterprise Custom (Agent Pages) | $19M total ($15M Series A, Jul 2025); Sitecore acquisition reported in competitor docs | Proprietary | No tier under $250/mo; Claude & Agent Pages locked behind Enterprise |
| **[AthenaHQ](https://athenahq.ai/plans)** | GEO Visibility | Visibility across 9–11 models, GA4/GSC sync, `robots.txt`/`llms.txt` gen | SMB / Enterprise | Free ($25/300 credits); Starter **$295/mo** (1 region, no API); Enterprise Custom | $2.7M Seed (YC W25); **Acquired by BloomReach (Nov 2026)** | Proprietary | Steep jump from $295 Starter to Enterprise; API & overages gated |
| **[Ahrefs Brand Radar](https://ahrefs.com/brand-radar)** | GEO & Bot Analytics | 627M+ prompt index, custom prompts, free beta AI Bot Visits in Web Analytics | SMB / Agency / Enterprise | Index **$199/mo**; Custom Prompts $50–$699/mo (all models) on top of core Ahrefs ($129–$449/mo) | Profitable private SEO incumbent; 3,000+ Brand Radar cos | Proprietary | Claude costs **8 checks/update**; full stack exceeds $800+/mo |
| **[Semrush AI](https://www.semrush.com/pricing/ai/)** | GEO Visibility | Standalone AI Visibility Toolkit + SEO/AI bundles + Enterprise AIO | SMB / Agency / Enterprise | **$99/mo per domain** (+$60/50 prompts); SEO+AI bundles $199–$549/mo | Public SEO incumbent | Proprietary | Per-domain pricing punishes agencies; no origin bot-log enforcement |
| **[Cloudflare AI Crawl Control](https://developers.cloudflare.com/ai-crawl-control/features/pay-per-crawl/what-is-pay-per-crawl/)** | Bot Attribution & Infra | Edge AI crawler telemetry, WAF rules, and **Pay Per Crawl** beta (Stripe payouts) | Dev / SMB / Enterprise | Included on **Free ($0)**; Pro $20/mo; Business $200/mo; Enterprise Custom | Public CDN/edge giant | Proprietary | **Cloudflare-only**; free tier trusts self-declared User-Agents; **zero link to citations or revenue** |
| **[TollBit](https://tollbit.com/bot-paywall/)** | Agentic Monetization | Two-sided AI licensing marketplace + bot paywall at request layer | Publishers / Enterprise | Free for publishers (0% rev share); undisclosed fee charged to AI buyers | **$31M total** ($24M Series A, Sep 2024) | Proprietary | Requires subdomain bot redirect; publisher-only, not B2B SaaS growth |
| **[GEO Optimizer](https://github.com/Auriti-Labs/geo-optimizer-skill)** | Open Source (Linter) | Python CLI, GitHub Action & MCP server scoring 47 static GEO checks + BYOK citations | Dev / Technical SEO | OSS Free; hosted GeoReady from $19/mo | Indie OSS (2,900+ CI tests) | **MIT** | Static readiness linter only; **no server-side bot logs or real referral tracking** |
| **[AI Crawler Analytics](https://github.com/AI-Advisors/ai-crawler-analytics)** | Open Source (GTM Tag) | Server-side GTM template logging AI crawlers & referrals into GA4 | Analytics Engineers | Free (self-hosted in GTM Server + GA4) | Early-stage OSS | **Apache-2.0** | **No IP/ASN verification** (UA only); trapped inside GA4; no dashboards or WAF export |
| **[HitKeep](https://github.com/topics/ai-analytics)** | Open Source (Log Parser) | Cookieless self-hosted server-log analyzer tracking humans, bots, and revenue | Self-hosters / Devs | Free (self-hosted Docker/Python) | Early-stage OSS | Open Source | Passive log parser only; no cryptographic bot verification, no GEO fixes or edge control |

### 2.3 The Open-Source Whitespace

Across GitHub in late 2026, three critical gaps remain completely unowned by a category-defining open-source project:
1. **No Unified "Crawl → Referral → Revenue" Closed Loop:** Static linters don't see live bots; log parsers don't connect to Stripe/Shopify revenue or AI citations.
2. **No Open Cryptographic Bot Identity Layer:** Existing OSS log parsers trust spoofable `User-Agent` strings despite a **45% surge in AI bot spoofing**. No drop-in OSS middleware verifies `Signature-Agent` / Web Bot Auth + official IP CIDR ranges across Cloudflare, Vercel, Nginx, and AWS.
3. **No "Dark AI" Attribution Engine:** When ChatGPT desktop/mobile apps strip `Referer` headers, Google Analytics dumps those high-intent buyers into "Direct." Nobody has an open-source probabilistic attribution model joining server-side retrieval crawls (e.g., `OAI-SearchBot` / `ChatGPT-User` fetching `/pricing`) with subsequent human arrivals within a 5–30 minute window.

---

## 3. Open-Source Licensing & GitHub Strategy

### 3.1 License Comparison for Open-Core Billion-Dollar SaaS

| License | OSI Approved? | Cloud Clone Protection | GitHub Adoption Friction | Enterprise Legal Friction | Dual-License / `/ee` Fit | Proven Precedents |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **MIT** | Yes | None on core | Lowest (max stars) | Lowest | Core MIT + proprietary `/ee` | [PostHog](https://github.com/PostHog/posthog/blob/master/LICENSE), Langfuse, Umami |
| **Apache 2.0** | Yes | None on core (adds patent grant) | Very low | Lowest | Core Apache 2.0 + managed cloud / `/ee` | [Supabase](https://github.com/supabase/supabase/blob/master/LICENSE) |
| **AGPLv3** | Yes | Moderate (network copyleft forces fork disclosure) | Moderate (requires CLA) | High (drives paid commercial licenses!) | AGPLv3 server + **MIT tracker** + `/ee` | [Plausible](https://github.com/plausible/analytics/blob/master/LICENSE.md), [Cal.com](https://cal.com/blog/changing-to-agplv3-and-introducing-enterprise-edition) |
| **BSL 1.1** | No (Source-Available) | High (blocks competing SaaS up to 4 yrs) | High (community backlash risk) | Moderate–High (custom grant text) | Less need for `/ee` split | HashiCorp, CockroachDB, MariaDB |
| **FSL 1.1-ALv2** | No (Fair Source; SPDX) | High (blocks Competing Use; converts to Apache 2.0 after 2 yrs) | Moderate (cleaner than BSL) | Moderate (standardized text) | Clean anti-clone + Cloud/Enterprise | [Sentry](https://blog.sentry.io/introducing-the-functional-source-license-freedom-without-free-riding/), Codecov, Convex |

### 3.2 Recommended License Architecture for `aitrafficgravity.com`

Adopt the **Plausible + PostHog Hybrid Open-Core Model** from Day 1:

1. **Client SDKs, Edge Middleware, CLI & Open Bot Registry (`packages/sdk-*`, `packages/bot-registry`, `packages/cli`):** License under **MIT** (or **Apache 2.0**). Customers embed your middleware/snippet on production commercial sites—zero copyleft friction is mandatory for adoption.
2. **Core Analytics Server & Dashboard (`apps/ingest-worker`, `apps/dashboard`):** License under **AGPLv3** (if you want strict OSI open-source credibility + enterprise dual-license leverage) **or** **MIT** (if you want maximum viral GitHub star velocity like PostHog and rely on `/ee` + Cloud convenience as your moat). *Recommendation for a solo founder:* Start with **AGPLv3** on the server + **MIT** on all SDKs/trackers, with a **Contributor License Agreement (CLA)** bot on every PR so you retain full commercial dual-licensing rights.
3. **Enterprise & Multi-Tenant Agency Modules (`ee/`):** Proprietary commercial license (`AI Traffic Gravity Enterprise License`) gating SAML/OIDC SSO, SCIM, granular RBAC, white-label agency portals, audit logs, and SOC 2 compliance exports.

---

## 4. Monetization & Global MRR Playbook (Solo Founder in India → USD MRR)

### 4.1 Seven Concrete MRR Revenue Streams

1. **Managed Cloud SaaS (Primary MRR Engine):** Teams gladly pay to avoid hosting ClickHouse/Neon/Cloudflare pipelines, maintaining IP/ASN bot registries, and managing uptime.
2. **Dual-Axis Usage Metering:**
   * **Cheap Axis (High Margin):** Verified AI crawler & referral events (e.g., 100K/mo free → graduated overages at $5–$8 per additional 1M events, similar to PostHog/Langfuse).
   * **High-COGS Axis (Protected Margin):** Active multi-model LLM citation probes billed via strict monthly credit packs or BYOK—never "unlimited" flat-rate probes.
3. **Agency & White-Label Workspaces:** SEO/GEO agencies manage 10–100 client domains and pay high-margin recurring fees ($199–$499/mo) for custom domains (`gravity.agency.com`), removed branding, and client-facing PDF/link reports.
4. **Enterprise Self-Hosted `/ee` License Keys:** Sell annual self-hosted license keys ($499–$2,499/mo billed annually, benchmarked against n8n Business at €667/mo and Langfuse Enterprise at $2,499/mo) unlocking SSO, RBAC, audit logs, and offline/air-gapped keys.
5. **Agentic Edge Monetization (Post-MVP Take Rate):** Automated RSL `license.xml` + Web Bot Auth Pay-Per-Crawl gateway taking a small clearinghouse fee on publisher-to-AI-lab licensing payouts.
6. **Paid Connectors & Data Feeds:** Proprietary BI connectors (BigQuery, Snowflake, Looker Studio) and anonymized industry "AI Gravity Index" benchmark APIs.
7. **GitHub Sponsors (Supplementary):** 0% fee on personal sponsorships (confirmed working for Indian personal accounts via Stripe Connect + W-8BEN; [GitHub Docs](https://docs.github.com/en/sponsors/getting-started-with-github-sponsors/about-github-sponsors)). Treat as community goodwill, not core MRR.

### 4.2 Pricing Architecture & Unit-Economics Safeguards

| Plan | Price (USD) | Target Buyer | Included Quotas | Key Features |
| :--- | :--- | :--- | :--- | :--- |
| **OSS Self-Hosted** | **$0** | Devs / Privacy teams | Unlimited (bring your own infra) | Core edge SDKs, bot verifier, dashboard, `robots.txt`/RSL generator (AGPLv3) |
| **Cloud Free** | **$0/mo** | Indie hackers / Testing | 1 site, 50K AI events/mo, 30-day retention, BYOK probes | Instant cloud onboarding, verified bot feed, basic referral attribution |
| **Cloud Pro** | **$29/mo** | SaaS founders / Creators | 3 sites, 500K events/mo, 1-yr retention, 300 LLM probe credits | Dark AI attribution, Stripe/Polar revenue sync, Slack/Discord alerts, Markdown edge serving |
| **Cloud Growth** | **$99/mo** | Scaling startups | 10 sites, 3M events/mo, 2-yr retention, 1,500 probe credits | Multi-seat RBAC, API/MCP access, automated PR remediation, overages $6/1M events |
| **Agency White-Label** | **$249/mo** | SEO / GEO Agencies | 25 client workspaces, 10M events/mo, custom domain | Zero branding, client read-only portals, automated monthly pitch & ROI reports |
| **Enterprise / Self-Hosted EE** | **$999+/mo** *(annual)* | Mid-market & Enterprise | Custom volume / air-gapped self-host key | SAML SSO/SCIM, audit logs, SLA, dedicated warehouse sync, custom legal/DPA |

**Critical Unit-Economics Rules (2026):**
* **Floor Self-Serve Pricing at $29/mo:** Fixed MoR fees ($0.40–$0.50/txn) plus international surcharges eat 10–14% of $5–$9 plans; at $29/mo+, effective payment fees stay near 6–7.5%.
* **Protect AI Probe Margins:** Output tokens cost 5x–6x input tokens ([CloudZero, Sep 2026](https://www.cloudzero.com/blog/llm-api-pricing-comparison/)). Target **≥60% gross margin** on probe packs by combining **model routing** (40–85% savings using Flash/DeepSeek for extraction), **prompt caching** (50–90% off reads), and **Batch APIs** (50% off scheduled overnight checks).

### 4.3 Global Payment Stack for Solo Founders in India (2026)

| Provider | Model & India Support | Verified 2026 Fees (USD) | Payout to India | Tax / Compliance | Verdict for `aitrafficgravity.com` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **[Polar.sh](https://polar.sh/docs/merchant-of-record/fees)** | **MoR** (OSS-native; meters, credits, license keys, MCP). **Works in India** via Stripe Connect Express payouts | Starter: $0/mo, **5% + $0.50** (+1.5% non-US). Pro ($20/mo): **3.8% + $0.40** (breakeven ~$1,379/mo) | Direct **INR** to Indian bank via Stripe Connect Express | Full MoR (global VAT/sales tax handled) | **#1 Primary Choice for Launch.** Zero US LLC needed; built-in usage metering & license keys for `/ee` |
| **[Paddle](https://www.paddle.com/pricing)** | **MoR** (mature B2B SaaS standard). **Works in India** | Flat **5% + $0.50** all-inclusive (no separate non-US surcharge published) | Monthly wire or Payoneer (15–45 day lag; up to 1.5% FX) | Full MoR (global VAT/sales tax + India GST) | **#2 Best Backup / Scale MoR.** Great once B2B invoicing & lower international fees matter |
| **[Dodo Payments](https://dodopayments.com/pricing)** | **MoR** (India/AI SaaS focus). **Works in India** | 4% + $0.40 base + 1.5% intl + 0.5% sub = **6% + $0.40** non-US sub; $1/M metered events | Twice/mo; $5 fee <$1k; SWIFT $25; reviews note USD/EUR/GBP payouts | Full MoR (190+ countries; INR/UPI checkout for India) | Strong option if heavy Indian UPI + global mix; verify e-FIRA process first |
| **[Lemon Squeezy](https://www.lemonsqueezy.com/pricing)** | **MoR** (Stripe-owned). Degraded India payouts | 5% + $0.50 + 1.5% intl + 0.5% sub (often **6–9% effective**) | Forced onto **PayPal (3% cap $30 + FX)** without pre-approved Stripe India | Full MoR (80+ countries) | **Avoid for new Indian founders** due to PayPal payout penalty |
| **[Stripe India](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india)** | **Direct PSP** (NOT MoR). **Invite-only in 2026** | Requires invite or US LLC/C-Corp (Stripe Atlas $500) | US bank → wire, or invited INR | **You handle global VAT/GST** + US Form 5472 ($25k penalty) + RBI ODI/FLA | **Skip US LLC until >$5K–$10K MRR** to avoid dual-country compliance drag |
| **[Razorpay Intl](https://razorpay.com/pricing/)** | **Direct PSP** (NOT MoR). Native India | Intl cards ~3.54–6% all-in; **MoneySaver export bank transfer: 1% or ₹1,000 flat** (<₹1L) | Direct INR (T+1 to T+7) | **NOT MoR** (you file LUT, e-FIRA, foreign tax) | Pair with Polar for **Indian INR/UPI buyers** & **$5k+ annual enterprise bank wires** |

### 4.4 Realistic MRR Trajectory

* **Milestone 1 ($1K MRR — Months 2–4):** 25 Pro ($29) + 3 Growth ($99) = **$1,022 MRR**. Driven by GitHub Show HN / Product Hunt launch + "Check Your Site's Real AI Traffic in 60 Seconds" free analyzer tool.
* **Milestone 2 ($10K MRR — Months 6–10):** 120 Pro ($3,480) + 35 Growth ($3,465) + 12 Agency ($2,988) = **$9,933 MRR**. Driven by open-source community adoption, agency white-label referrals, and MCP/Dark AI features.
* **Milestone 3 ($100K+ MRR — Months 15–24):** 400 Pro + 180 Growth + 90 Agency + 45 Enterprise/Self-Hosted EE ($999+/mo) + usage overages = **$100K+ MRR ($1.2M+ ARR)**—clear Series A trajectory.

---

## 5. Full $0/Month Production Tech Stack & Hostinger Blueprint

### 5.1 Exactly How to Use Your Hostinger Business Plan (and What NOT to Put on It)

Per Hostinger's Dec 2026 limits ([Hostinger Plan Limits](https://www.hostinger.com/support/6976044-parameters-and-limits-of-hosting-plans-in-hostinger/); [Node.js Limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/)), your **Hostinger Business** plan provides **50 GB NVMe, unlimited bandwidth, unlimited websites, free Let's Encrypt SSL, daily backups, built-in CDN, 2 CPU cores / 3 GB RAM, 150 MySQL DBs (3 GB max each), and Business Email (1-yr trial)**—but **NO Python/Docker/Redis, NO inbound WebSockets, NO always-on background workers, and a 60-entry-process / 120s timeout ceiling**.

**Optimal DNS & Hosting Split for `aitrafficgravity.com`:**
* `aitrafficgravity.com` & `docs.aitrafficgravity.com` → **Hostinger Business** (Static Astro marketing site, Starlight docs, SEO blog, interactive ROI calculators, and branded `@aitrafficgravity.com` email). Zero wasted cost, fast CDN delivery.
* `app.aitrafficgravity.com` → **Cloudflare Pages** (Commercial use explicitly allowed; unlimited static bandwidth; 500 builds/mo free). **Do NOT use Vercel Hobby**—Vercel ToS §4 strictly bans commercial SaaS and can pause deployments with `503 DEPLOYMENT_PAUSED` ([Vercel Terms](https://vercel.com/legal/terms)).
* `ingest.aitrafficgravity.com` & `api.aitrafficgravity.com` → **Cloudflare Workers** (100K req/day free, commercial use allowed, globally distributed edge).

### 5.2 Complete $0/Month Architecture Stack (Verified Dec 2026 Quotas)

| Layer | Chosen Service | Exact 2026 Free-Tier Quota | Commercial Use? | Critical Gotcha & Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **Marketing & Docs** | **Hostinger Business** *(already owned)* | 50 GB NVMe, unlimited BW, free SSL, CDN, email | Yes | Deploy pure static Astro build via GitHub Actions SFTP/SSH; no heavy Node/DB |
| **SaaS Web App** | **Cloudflare Pages** (Next.js / React + Vite) | Unlimited static bandwidth, 500 builds/mo, 20K files | **Yes** | Keep dashboard SPA/static-rendered so dynamic API calls stay lean |
| **Edge Ingestion API** | **Cloudflare Workers** (TypeScript / Hono) | **100,000 req/day**, 10 ms CPU/req, 128 MB RAM | **Yes** | Keep ingestion <2 ms CPU: parse headers → write to WAE / batch buffer; zero heavy regex |
| **Hot Event Analytics** | **Cloudflare Workers Analytics Engine (WAE)** | **100,000 data points/day**, **10,000 SQL reads/day**, 3-mo retention | **Yes** | 20 blobs + 20 doubles per point; SQL API queried & cached for dashboard charts |
| **Cold Data Lake** | **Cloudflare R2** (+ Parquet / DuckDB) | **10 GB storage**, 1M Class A writes/mo, 10M Class B reads/mo, **$0 egress** | **Yes** | Batch-flush compressed JSONL/Parquet every 5 min (never 1 PUT per hit!) |
| **Transactional DB** | **Neon Postgres Free** (or Cloudflare D1) | **1 GB storage/project**, **100 CU-hrs/mo**, 10 branches, **60K MAU Better Auth** | **Yes** | Scales to zero after 5 min idle (never deletes like Render or 7-day-pauses like Supabase) |
| **Auth** | **Better Auth** (MIT, self-hosted / Neon) | **Unlimited users**, OAuth, orgs, 2FA, RBAC plugins ($0 forever) | **Yes** | Make Google/GitHub OAuth primary signup so launch spikes don't hit email caps |
| **Cache & Rate Limit** | **Upstash Redis Free** | 250 MB, **500K commands/mo**, 10 GB BW | **Yes** | Cache WAE dashboard SQL results for 5–15 min to protect read quotas |
| **Cron & Batch Jobs** | **Public GitHub Actions** + **Upstash QStash** | **Unlimited free runner minutes** (public repo!) + 1,000 QStash msgs/day | **Yes** | Run nightly DuckDB rollups, IP CIDR registry syncs & scheduled LLM probes on public GH Actions |
| **Transactional Email** | **Resend Free** | **3,000 emails/mo**, **100 emails/day**, 3 domains | **Yes** | Strict 100/day ceiling—use OAuth signup + queue non-urgent digest emails |
| **LLM Probing (MVP)** | **Google Gemini API Free** + **OpenRouter Free** | Gemini Flash/Flash-Lite free (5–15 RPM) + OpenRouter 50 req/day (1K/day w/ $10 one-time) | Yes (respect ToS) | Support **BYOK** on Free plan; use Batch API (50% off) once upgraded to paid |
| **Payments & MoR** | **Polar.sh** | **$0/mo** fixed; 5% + $0.50 per sale; native metering & license keys | **Yes** | Direct INR payouts via Stripe Connect Express; zero US LLC needed |

### 5.3 MRR-Triggered Upgrade Ladder (Zero Premature Spend)

| Growth Milestone | First Bottleneck Hit | Exact Upgrade | New Monthly Cost |
| :--- | :--- | :--- | :--- |
| **$0 MRR (Launch)** | None (<3K events/day) | Full $0/mo stack above | **$0/mo** |
| **~$50–$150 MRR** (>100K req/day or >10 ms CPU) | Workers Error `1027` / 10 ms CPU | **Cloudflare Workers Paid** (10M req, 30s CPU, 10M WAE pts, 50M D1 writes, 1M Queues) | **$5/mo** |
| **~$150–$300 MRR** (>100 emails/day) | Resend 100/day hard cap | **Resend Pro** (50K emails/mo, no daily cap) | **$25/mo total** |
| **~$300–$600 MRR** (>1 GB DB or >100 CU-hrs) | Neon compute/storage ceiling | **Neon Launch** (PayG ~$15–$25/mo) + **Gemini Tier 1** (~$15/mo Batch) | **~$55–$65/mo total** |
| **~$1,500+ MRR** (>10 GB hot SQL analytics) | WAE 3-mo retention / complex joins | **Tinybird Developer** ($25/mo+) or self-hosted **ClickHouse** on $20–$40 VPS | **~$95–$120/mo total** |

---

## 6. Product Requirements Document (PRD)

### 6.1 Product Vision & Mission

**Vision:** Become the default open-source telemetry and control plane for the Agentic Web—giving every website owner cryptographic visibility into who is crawling their content, which AI engines are sending revenue, and one-click control over how AI agents consume and pay for their site.

### 6.2 Target User Personas

1. **Alex (Indie SaaS Founder / Dev):** Ships fast on Next.js/Cloudflare, sees "Direct" traffic rising while Google clicks drop, refuses to pay $250–$500/mo for closed GEO dashboards, and trusts open-source tools they can inspect on GitHub.
2. **Priya (Technical SEO / Growth Lead at a B2B Startup):** Needs board-level proof of how much pipeline ChatGPT, Claude, and Perplexity actually drive—not vanity prompt scores—and wants actionable technical fixes (broken SSR, blocked retrieval bots, missing schema).
3. **Marcus (Agency Founder managing 15–50 Client Sites):** Pays $500–$1,200/mo across fragmented tools; wants one white-label dashboard proving AI ROI to clients every month.

### 6.3 Core Functional Requirements (Prioritized)

#### P0 — MVP Must-Haves (Weeks 1–6)
* **FR-01 — 5-Minute Multi-Platform Edge SDKs:** Drop-in TypeScript packages (`@aitrafficgravity/cloudflare`, `@aitrafficgravity/nextjs`, `@aitrafficgravity/express`) + Nginx/Caddy log shipper that capture requests asynchronously (`waitUntil`) with zero added latency to human visitors.
* **FR-02 — Cryptographic & IP/ASN Bot Verification Engine:** Automatically classify every AI bot hit into:
  * **Operator** (OpenAI, Anthropic, Perplexity, Google, Meta, ByteDance, Apple, Cohere, Mistral)
  * **Intent Category** (`Training`, `Search/Retrieval`, `User-Triggered Fetcher`, `Unknown/Spoofer`)
  * **Verification Status** (`Verified via Web Bot Auth / Signature-Agent`, `Verified via Official IP CIDR / Reverse DNS`, or `Spoofed / Unverified UA`).
* **FR-03 — Real AI Referral & Crawl-to-Refer Ratio Dashboard:** Track human visits arriving from ChatGPT, Perplexity, Claude, Gemini, Copilot, and Meta AI (via `Referer`, `utm_source`, and landing patterns) and compute live **Crawl-to-Refer Ratio** per AI engine and per URL.
* **FR-04 — Static GEO & Agent-Readiness Scanner:** Built-in CLI & web scanner auditing `robots.txt`, `llms.txt`, RSL `license.xml`, JSON-LD structured data, SSR vs. client-JS hydration visibility (detecting pages AI crawlers see as blank!), and HTTP 403/429 errors returned to retrieval bots.
* **FR-05 — One-Click Policy & Rule Exporter:** Generate copy-ready `robots.txt`, Cloudflare WAF expressions, Nginx `map` blocks, and RSL `license.xml` files to **allow retrieval bots** (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`) while **blocking pure training scrapers** (`GPTBot`, `CCBot`, `Bytespider`, `Meta-ExternalAgent`) or spoofers.
* **FR-06 — Self-Serve Cloud + Billing + One-Command Self-Host:** `docker compose up` self-hosting + Cloud signup via Better Auth (Google/GitHub OAuth) + Polar.sh Pro/Growth subscription checkout and usage metering.

#### P1 — Post-MVP Growth Drivers (Months 2–4)
* **FR-07 — "Dark AI" Probabilistic Attribution:** Correlate server-side user-triggered AI retrieval fetches (e.g., `ChatGPT-User` hitting `/pricing` at `14:02:11`) with unattributed human arrivals on the same URL within a configurable 1–15 minute window, tagging estimated Dark AI sessions with confidence scores.
* **FR-08 — Revenue Attribution Webhooks:** Native Stripe, Polar, Paddle, and Shopify webhook ingestion linking AI referrals & Dark AI sessions directly to MRR, signups, and checkout conversions (**Crawl-to-Revenue Metric**).
* **FR-09 — Edge Markdown Serving (Open-Source AXP):** Optional middleware mode that detects verified retrieval bots and serves ultra-clean, token-efficient Markdown + JSON-LD (stripping nav/footer/JS bloat) to maximize citation accuracy and cut origin bandwidth.
* **FR-10 — Metered & BYOK Multi-Model Citation Probes:** Scheduled weekly prompt probes across Gemini, OpenAI, Perplexity, and Claude (using Batch APIs + prompt caching) correlated directly against real server-side crawl logs.

#### P2 — Scale & Enterprise (Months 5–12)
* **FR-11 — Agency White-Label Workspaces (`/ee`):** Custom domains, custom branding, client invite links, and automated monthly PDF/email ROI digests.
* **FR-12 — Enterprise Governance (`/ee`):** SAML/OIDC SSO, SCIM provisioning, RBAC, immutable audit logs, and offline signed license keys.
* **FR-13 — MCP Server & Auto-PR Bot:** Official `aitrafficgravity` MCP server so founders can ask Claude/Cursor *"Which pages did ClaudeBot crawl this week that returned 403 or had zero citations?"* and auto-open GitHub PRs fixing schema/SSR gaps.

### 6.4 Non-Functional Requirements & North Star Metrics

* **Ingestion Latency:** `< 2 ms` added CPU time on Cloudflare Workers; non-blocking `ctx.waitUntil()` dispatch so origin TTFB is unaffected.
* **Privacy by Design:** Zero third-party cookies, zero raw IP storage (salted daily rotating hash for session deduplication), compliant with GDPR and India's DPDP Act.
* **North Star Metrics:**
  * *OSS Adoption:* GitHub Stars, Weekly Active Edge Installs (unique verified domains sending ≥100 events/wk).
  * *Monetization:* Free-to-Paid Conversion Rate (target ≥4%), Net Dollar Retention (target ≥115% via event & agency expansion), Gross Margin (target ≥80%).

---

## 7. Technical Requirements Document (TRD)

### 7.1 High-Level System Architecture

```mermaid
flowchart TB
    subgraph CustomerEdge["Customer Infrastructure (MIT SDKs)"]
        CFM["Cloudflare Worker Middleware"]
        NXM["Next.js / Vercel / Express SDK"]
        NGX["Nginx / Caddy Log Shipper"]
    end

    subgraph Hostinger["Hostinger Business (aitrafficgravity.com)"]
        MKT["Marketing Site & SEO Blog (Astro Static)"]
        DOC["Documentation (Starlight)"]
    end

    subgraph CloudEdge["Cloudflare Edge ($0/mo Free Tier -> $5/mo Paid)"]
        ING["Ingest Worker (ingest.aitrafficgravity.com)"]
        VER["Bot Verifier (Web Bot Auth + CIDR Cache)"]
        WAE["Workers Analytics Engine (Hot 90-Day SQL)"]
        R2["Cloudflare R2 (Cold Parquet Lake)"]
        APP["Dashboard SPA (Cloudflare Pages: app.*)"]
    end

    subgraph ControlPlane["Control Plane & Batch ($0/mo Free Tier)"]
        NEON["Neon Postgres (Tenants, Sites, Keys, Rules)"]
        AUTH["Better Auth (OAuth + Orgs)"]
        UPST["Upstash Redis (Query Cache & Rate Limit)"]
        GHA["Public GitHub Actions (CIDR Sync, DuckDB Rollups, LLM Probes)"]
        POL["Polar.sh MoR (Billing, Meters, EE Keys)"]
    end

    CFM & NXM & NGX -->|"Async POST /v1/ingest (JSON Batch)"| ING
    ING --> VER
    VER -->|"writeDataPoint (<2ms CPU)"| WAE
    VER -->|"Batched JSONL/Parquet"| R2
    APP -->|"Cached SQL Queries"| UPST --> WAE
    APP -->|"Auth & Config"| AUTH --> NEON
    POL -->|"Subscription & Meter Webhooks"| NEON
    GHA -->|"Daily Official Bot IP JSON"| VER
    GHA -->|"Nightly Parquet Compaction"| R2
```

### 7.2 Monorepo Structure (Open-Core Clean Boundaries)

Following Lauren Tan's **Layer 1 Architecture** rule (*make illegal cross-boundary imports structurally impossible*), enforce strict Turborepo + ESLint `no-restricted-imports` boundaries so open-source packages can **never** import proprietary `/ee` code or leak secrets:

```text
aitrafficgravity/
├── packages/
│   ├── bot-registry/        # MIT: Auto-updated JSON of AI bot CIDRs, ASNs, UAs, intents
│   ├── verifier/            # MIT: Web Bot Auth (Signature-Agent) + CIDR radix-tree matcher
│   ├── sdk-cloudflare/      # MIT: Drop-in Cloudflare Worker wrapper
│   ├── sdk-nextjs/          # MIT: Next.js / Edge middleware wrapper
│   ├── sdk-node/            # MIT: Express / Fastify / Hono middleware
│   ├── cli/                 # MIT: `npx aitrafficgravity audit <url>` GEO/SSR/RSL CLI
│   └── shared-types/        # MIT: Strict Zod schemas & TypeScript contracts
├── apps/
│   ├── ingest-worker/       # AGPLv3: Cloudflare Worker ingestion & WAE/R2 writer (Hono)
│   ├── api/                 # AGPLv3: Control plane API (sites, rules, webhooks, query proxy)
│   ├── dashboard/           # AGPLv3: React + Vite + Tailwind + ECharts SPA (CF Pages)
│   └── marketing-site/      # MIT: Astro static site + Starlight docs (deployed to Hostinger)
├── ee/                      # PROPRIETARY: SSO/SAML, RBAC, White-label Agency, License Validator
├── infra/
│   ├── docker-compose.yml   # One-command self-hosting (Postgres + ClickHouse/DuckDB + App)
│   └── github-workflows/    # Public GH Actions: CIDR sync, CI, property tests, Hostinger deploy
├── LICENSE                  # AGPLv3 (root) + MIT per-package LICENSE + ee/LICENSE
└── turbo.json
```

### 7.3 Core Data Schemas

#### A. Transactional Schema (Neon Postgres — Drizzle ORM)
```sql
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free', -- 'free' | 'pro' | 'growth' | 'agency' | 'enterprise'
  polar_customer_id TEXT UNIQUE,
  polar_subscription_id TEXT,
  monthly_event_quota BIGINT NOT NULL DEFAULT 50000,
  probe_credits_remaining INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  domain TEXT NOT NULL,
  ingest_key_hash TEXT UNIQUE NOT NULL, -- SHA-256 of public ingest token
  dark_ai_window_sec INT NOT NULL DEFAULT 600,
  markdown_edge_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(org_id, domain)
);

CREATE TABLE revenue_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  site_id UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  provider TEXT NOT NULL, -- 'stripe' | 'polar' | 'paddle' | 'shopify'
  external_event_id TEXT UNIQUE NOT NULL, -- Idempotency key
  amount_cents BIGINT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  attributed_engine TEXT, -- 'chatgpt' | 'perplexity' | 'claude' | 'gemini' | 'dark_ai' | NULL
  attribution_confidence REAL, -- 1.0 deterministic referer/utm, 0.4-0.85 probabilistic Dark AI
  landing_path TEXT,
  occurred_at TIMESTAMPTZ NOT NULL
);
```

#### B. High-Volume Telemetry Schema (Cloudflare Workers Analytics Engine)
Each `env.GRAVITY_AE.writeDataPoint(...)` call records:
* `indexes`: `[site_id]` (exact partition key, ≤96 bytes)
* `blobs` (up to 20 strings): `[event_type, bot_operator, bot_name, bot_intent, verification_status, referral_engine, path, http_method, country, content_type]`
* `doubles` (up to 20 numbers): `[http_status, response_bytes, origin_latency_ms, is_spoofed, is_human_referral, sampling_weight]`

### 7.4 Core API Contracts

* **`POST https://ingest.aitrafficgravity.com/v1/ingest`**
  * Auth: `X-Gravity-Key: grv_live_...`
  * Payload: Batched array (1–50 events) of `{ ts, path, method, status, ua, referer, ip_prefix_or_hash, signature_agent, utm_source, latency_ms, bytes }`.
  * Processing: Validate Zod schema → match CIDR/ASN + optional `Signature-Agent` → write to WAE (`<2 ms` CPU) → return `202 Accepted`.
* **`GET https://api.aitrafficgravity.com/v1/sites/:siteId/metrics?range=30d`**
  * Auth: Session cookie or `Authorization: Bearer grv_pat_...`
  * Caching: Upstash Redis key `metrics:{siteId}:{range}` (TTL 300s) wrapping WAE SQL API queries.
  * Returns: `{ total_bot_hits, verified_pct, spoofed_hits, human_ai_referrals, crawl_to_refer_ratio, by_engine[], top_crawled_paths[], top_converting_paths[] }`.
* **`POST https://api.aitrafficgravity.com/v1/sites/:siteId/policy/export`**
  * Input: `{ training_bots: "block", retrieval_bots: "allow", spoofers: "block", rsl_rate_per_1k_usd: 2.50 }`
  * Output: Verified artifacts for `robots.txt`, Cloudflare WAF expression, Nginx config snippet, and RSL `license.xml`.

### 7.5 Vibe-Coding Engineering Guardrails (Lauren Tan Layer 1–3 Verification)

To keep your codebase clean while building rapidly with AI coding agents:
1. **Layer 1 (Architecture):** Strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), Zod schemas as single source of truth, and ESLint import-boundary rules blocking OSS → `/ee` imports.
2. **Layer 2 (Static & Property Tests):** Run `fast-check` property-based tests on (a) IP CIDR matching & bot classification, (b) Polar.sh webhook idempotency & subscription state transitions (never allow illegal states like `canceled → active` without a valid payment event), and (c) SQL query builder escaping.
3. **Layer 3 (Empirical Runtime Verification):** Build one deterministic CLI test harness (`pnpm verify:e2e`) that boots the local Wrangler Worker + Neon test branch + Playwright dashboard, replays 500 synthetic bot/spoof/referral requests, and asserts exact SQL counts and UI rendering before any PR merges.
4. **One-Way Door Gates:** Require manual human approval before deploying production Polar.sh webhook keys, Neon schema migrations, npm package publishes, or GitHub release tags.

---

## 8. MVP Execution Blueprint (6-Week Solo Build Plan)

### MVP Scope Guardrail (Ruthless Focus)

* **IN Scope for MVP:**
  * Open-source `bot-registry` + `verifier` + Cloudflare & Next.js SDKs + `npx aitrafficgravity audit <url>` CLI.
  * Live ingestion Worker + WAE hot analytics + Neon Postgres + Better Auth (Google/GitHub OAuth).
  * Core Dashboard: Verified vs. Spoofed Bot Traffic, Real AI Referrals, Crawl-to-Refer Ratio per engine, Top Crawled Pages (with 403/404/SSR flags), and One-Click `robots.txt` / Cloudflare WAF / RSL `license.xml` Generator.
  * Marketing site + interactive **Free Instant AI Readiness Audit** widget hosted on **Hostinger Business** (`aitrafficgravity.com`).
  * Polar.sh Pro ($29/mo) & Growth ($99/mo) checkout + metered event tracking.
* **OUT of Scope for MVP (Deferred to Post-MVP):**
  * Paid multi-model synthetic prompt scraping (support BYOK CLI only in MVP), Enterprise SAML SSO, Agency white-label custom domains, Edge Markdown rewriting, and Pay-Per-Crawl clearinghouse payouts.

### Week-by-Week Build Schedule

| Week | Milestone | Concrete Deliverables & Empirical Exit Gate |
| :--- | :--- | :--- |
| **Week 1** | **Monorepo, Bot Registry & Verifier** | Init Turborepo, MIT/AGPLv3 licenses, ESLint boundaries, `packages/bot-registry` (daily GH Action syncing official OpenAI/Anthropic/Perplexity/Google/Meta IP JSONs), `packages/verifier` with 100% passing `fast-check` property tests. |
| **Week 2** | **Edge Ingestion & Storage Pipeline** | Build `apps/ingest-worker` (Hono on CF Workers) writing to WAE + batched R2 archive. Verify `<2 ms` CPU execution under load test (1,000 req replay) via Wrangler. |
| **Week 3** | **Control Plane, Auth & Billing** | Provision Neon Postgres + Better Auth (GitHub/Google OAuth) + Upstash Redis query cache + Polar.sh webhook handler (with idempotency property tests) + `docker-compose.yml` self-host bundle. |
| **Week 4** | **Dashboard UI & Policy Exporter** | Build `apps/dashboard` on Cloudflare Pages: Overview KPIs, Bot vs. Spoofer table, Crawl-to-Refer chart, Page Diagnostics, and `robots.txt` / WAF / RSL generator. Pass Playwright E2E harness. |
| **Week 5** | **SDKs, CLI & Hostinger Marketing Site** | Publish `@aitrafficgravity/cloudflare`, `@aitrafficgravity/nextjs`, and `npx aitrafficgravity audit` to npm. Deploy Astro marketing site + Starlight docs + Free Instant Audit landing page to **Hostinger Business** (`aitrafficgravity.com`). |
| **Week 6** | **Hardening & Public Launch** | Security audit (token hashing, rate limits, CORS, zero PII logs), record 90-second demo video, publish public GitHub repo, and launch on **Hacker News (Show HN)**, **Product Hunt**, **Reddit (`r/selfhosted`, `r/SEO`, `r/webdev`, `r/SaaS`)**, and **X**. |

---

## 9. Post-MVP Roadmap: From Indie Tool to $1B Category Leader

### Phase 2 (Months 2–4): Closed-Loop Revenue & Edge Optimization
* **"Dark AI" Probabilistic Attribution Engine:** Join real-time `ChatGPT-User` / `Perplexity-User` retrieval timestamps with subsequent human arrivals on the same path, surfacing the hidden AI traffic that Google Analytics mislabels as "Direct."
* **Revenue Webhooks (`Stripe`, `Polar`, `Paddle`, `Shopify`):** Compute exact **Revenue per 1,000 AI Crawls** and **AI-Attributed MRR**.
* **Open-Source Edge Markdown Serving (AXP):** Toggleable middleware serving clean Markdown + JSON-LD to verified retrieval bots while keeping rich HTML for humans—eliminating JS-rendering blind spots.
* **Metered Multi-Model Citation Probes:** Optional credit-based weekly prompt checks (Gemini Batch API + OpenRouter + Claude) tied directly to your server-side crawl data.

### Phase 3 (Months 5–9): Agencies, Enterprise `/ee` & Agentic Workflows
* **Agency White-Label Suite (`/ee`):** Multi-client workspace switcher, custom CNAME domains, automated branded monthly PDF reports, and agency pitch audits.
* **Enterprise Self-Hosted Edition (`/ee`):** Signed annual license keys unlocking SAML/OIDC SSO, SCIM, RBAC, audit logs, BigQuery/Snowflake/ClickHouse sinks, and air-gapped deployments.
* **Official MCP Server + Auto-Remediation GitHub App:** Connect Claude Code/Cursor directly to your AI Traffic Gravity telemetry; automatically open PRs adding missing JSON-LD, fixing broken SSR routes, or updating `robots.txt` policies.

### Phase 4 (Months 10–24+): The Agentic Web Clearinghouse ($1B+ Expansion)
* **RSL + Web Bot Auth Pay-Per-Crawl Gateway:** Allow publishers and SaaS docs sites to monetize verified AI training/RAG crawlers via cryptographic HTTP payment headers (`crawler-exact-price`), turning AI Traffic Gravity from an analytics cost center into a **revenue generator** for every customer.
* **AI Gravity Global Index:** Publish anonymized, cross-network benchmarks (e.g., live industry Crawl-to-Refer ratios, spoofer threat intelligence feeds) as a high-margin B2B data API and PR magnet.

---

## 10. Product Design Specification: AI Traffic Gravity

### 10.1 Brand Identity & Aesthetic Direction

* **Brand Concept:** *"Gravity"* represents the invisible pull a website exerts on AI engines and autonomous agents—turning silent bot crawls into measurable human arrivals and revenue.
* **Visual Persona:** **Precision Telemetry Dark-Mode First** (inspired by Linear, PostHog, and Cloudflare Radar—crisp data density, zero marketing fluff, instantaneous scannability for engineers and growth leads).

### 10.2 Design System Tokens

| Token | Value | Usage |
| :--- | :--- | :--- |
| **Canvas Background** | `#090B10` (Deep Obsidian) | Primary app shell & marketing hero background |
| **Elevated Surface** | `#111520` (Slate Glass) | Cards, tables, sidebar, chart containers (`1px solid #1E2538`) |
| **Primary Accent** | `#6366F1` (Gravity Indigo) | Primary CTAs, active nav states, verified AI referral series |
| **Verified Signal** | `#10B981` (Telemetry Emerald) | Cryptographically verified bots, positive Crawl-to-Refer delta, revenue |
| **Spoofer / Threat** | `#F43F5E` (Crimson Alert) | Spoofed User-Agents, HTTP 403/5xx retrieval errors, blocked scrapers |
| **Dark AI / Probabilistic** | `#F59E0B` (Amber Pulse) | Dark AI attributed sessions, training-only crawler warnings |
| **Primary Text** | `#F8FAFC` / Secondary `#94A3B8` | High-contrast WCAG AA+ readability on dark surfaces |
| **Typography** | `Inter` (UI) + `JetBrains Mono` (Metrics/IPs/Logs) | Tabular numerals (`font-variant-numeric: tabular-nums`) on all metrics & ratios |

### 10.3 Information Architecture & Screen-by-Screen UX Design

#### Screen 1: Marketing Homepage & Instant Free Audit (`aitrafficgravity.com` on Hostinger)
* **Hero Section:** Headline: *"See Which AI Bots Crawl You—And Which Ones Actually Pay You."* Subheadline highlighting open-source, 5-minute edge install, and cryptographic bot verification.
* **Interactive Lead Magnet (Above the Fold):** Single input box (`Enter your domain, e.g., acme.com` → `Run Free AI Gravity Audit`). Runs a live check returning an instant **0–100 AI Gravity Score** showing `robots.txt` bot blocks, SSR visibility, JSON-LD readiness, and RSL status—with a 1-click CTA: *"Install the 5-Minute Edge SDK to See Live Bot & Revenue Traffic."*
* **Social Proof & Open-Source Bar:** Live GitHub star badge, MIT/AGPLv3 transparency badge, "Works with Cloudflare, Next.js, Vercel, Nginx, Express" logo strip, and interactive code-snippet switcher showing a 6-line install.

#### Screen 2: 5-Minute Zero-Friction Onboarding Flow (`app.aitrafficgravity.com/onboarding`)
* **Step 1:** Sign in with GitHub or Google (1 click via Better Auth).
* **Step 2:** Add domain (`example.com`) → choose stack tab (`Cloudflare Worker`, `Next.js Middleware`, `Nginx`, `Docker Self-Host`).
* **Step 3:** Copy 6-line pre-configured snippet containing `grv_live_...` key.
* **Step 4 (Live Verification Pulse):** Real-time listener polls `/v1/sites/:id/ping` and shows a green **"Connected — First Verified Bot Event Received"** celebration state (plus a *"Send Test GPTBot Event"* button so users verify their setup in 10 seconds).

#### Screen 3: Gravity Command Center (Primary Dashboard)
* **Top KPI Strip (4 High-Signal Cards):**
  1. **Verified AI Bot Hits** (with % Training vs. % Retrieval split bar)
  2. **Spoofed / Fake AI Bots Caught** (Crimson badge + estimated bandwidth saved)
  3. **Human AI Referrals + Dark AI** (broken down by ChatGPT, Claude, Perplexity, Gemini)
  4. **Global Crawl-to-Refer Ratio & AI Revenue** (e.g., `142:1` · `$4,280 attributed`)
* **Primary Visualization (Dual-Axis Time Series):** Overlaid bar chart of *Verified AI Crawls by Engine* vs. line chart of *Human AI Referrals & Conversions*—immediately revealing whether a crawl spike led to traffic.
* **Engine Gravity Leaderboard Table:** Columns: `AI Engine` | `Verified Crawls` | `Spoofed Attempts` | `Human Referrals` | `Crawl:Refer Ratio` | `Avg HTTP Status` | `Attributed Revenue`.

#### Screen 4: Verified Bot & Spoofer Inspector (`/sites/:id/bots`)
* **Filter Bar:** Engine, Intent (`Training`, `Retrieval`, `User-Fetch`), Verification (`Web Bot Auth`, `IP/CIDR Verified`, `Spoofed UA`), Status (`200`, `403`, `429`, `5xx`).
* **Live Stream Table (Monospace):** Timestamp, Bot Name, Verification Shield icon (Green check vs. Red broken shield for spoofers), ASN/Org, Requested Path, Latency, and **Expandable Inspection Drawer** showing raw headers, CIDR match proof, and a 1-click *"Add to Block Policy"* button.

#### Screen 5: Page Gravity & Broken-Retrieval Diagnostics (`/sites/:id/pages`)
* Ranks every URL by **AI Gravity Score** (retrieval crawls × referral conversions).
* Highlights **"Silent Leaks"** in amber/red: high-value pages (like `/pricing` or `/docs`) that `OAI-SearchBot` or `Claude-SearchBot` crawled 500+ times but returned `403 Forbidden`, `5xx`, or empty client-side JS shells.

#### Screen 6: Edge Policy & RSL Monetization Studio (`/sites/:id/policy`)
* Interactive visual toggle matrix by AI operator:
  * *Training Scrapers (`GPTBot`, `CCBot`, `Meta-ExternalAgent`, `Bytespider`)* → Toggle `Allow / Rate-Limit / Block / Require RSL Payment`
  * *Live Retrieval & Search Bots (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`)* → Toggle `Allow / Serve Clean Markdown (Post-MVP)`
  * *Spoofed AI User-Agents* → Toggle `Auto-Block (403)`
* **Live Code Preview Pane (Right Side):** Updates in real time across 4 copyable tabs: `robots.txt`, `Cloudflare WAF Rule`, `Nginx Config`, and `RSL license.xml`—plus a 1-click *"Export as GitHub PR"* action.

---

## 11. Sources & Verification Notes

* **Market & Competitor Data:** [Dimension Market Research (Feb 2026)](https://dimensionmarketresearch.com/report/generative-engine-optimization-geo-market/), [GlobeNewswire Profound Series D (Sep 2026)](https://www.globenewswire.com/news-release/2026/09/15/3362180/0/en/profound-raises-180m-series-d-at-1-8b-valuation-to-build-the-ai-platform-for-marketing-teams.html), [SE Ranking AI Traffic Study (Dec 2026)](https://seranking.com/blog/ai-traffic-research-study/), [Goodie AI Report (May 2026)](https://higoodie.com/blog/ai-search-traffic-report-2026/), [DataDome H1 2026 Bot Report](https://datadome.co/resources/bot-and-agent-security-report/ai-traffic-trends/), [SEOMator / Cloudflare Radar Crawl-to-Refer (Nov 2026)](https://seomator.com/blog/crawl-to-refer-ratio-ai-crawlers-llm-bots), [Cloudflare AI Crawl Control Changelog (Apr 2026)](https://developers.cloudflare.com/changelog/product/ai-crawl-control/), [RSL Standard](https://rslstandard.org/), [Practical DevSecOps MCP Report (Jun 2026)](https://www.practical-devsecops.com/mcp-security-statistics-2026-report/).
* **Open-Core Licensing & Payments:** [PostHog LICENSE](https://github.com/PostHog/posthog/blob/master/LICENSE), [Plausible LICENSE.md](https://github.com/plausible/analytics/blob/master/LICENSE.md), [Cal.com AGPLv3](https://cal.com/blog/changing-to-agplv3-and-introducing-enterprise-edition), [Sentry FSL](https://blog.sentry.io/introducing-the-functional-source-license-freedom-without-free-riding/), [Polar.sh Fees & Countries](https://polar.sh/docs/merchant-of-record/fees), [Paddle Pricing](https://www.paddle.com/pricing), [Dodo Payments Pricing](https://dodopayments.com/pricing), [Stripe India Invite-Only Docs](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india), [Razorpay Pricing](https://razorpay.com/pricing/), [CloudZero LLM Pricing (Sep 2026)](https://www.cloudzero.com/blog/llm-api-pricing-comparison/).
* **Hosting & Free-Tier Infrastructure:** [Hostinger Plan Limits (Dec 2026)](https://www.hostinger.com/support/6976044-parameters-and-limits-of-hosting-plans-in-hostinger/), [Hostinger Node.js Limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/), [Cloudflare Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/), [Cloudflare Pages Limits](https://developers.cloudflare.com/pages/platform/limits/), [Cloudflare WAE Pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [Vercel Legal Terms](https://vercel.com/legal/terms), [Neon Postgres Plans](https://neon.com/docs/introduction/plans), [Upstash Pricing](https://upstash.com/pricing/redis), [Resend Pricing](https://resend.com/pricing), [GitHub Actions Billing](https://docs.github.com/billing/managing-billing-for-github-actions/about-billing-for-github-actions), [OpenRouter Pricing](https://openrouter.ai/pricing).
* **Notes / Items to Confirm Before Launch:** Confirm Polar.sh's exact current payout fee/threshold inside your Polar dashboard, verify GST LUT / export invoicing requirements with an Indian CA before your first USD remittance, and note that Scrunch AI's reported June 2026 acquisition by Sitecore was cited in competitor comparisons without an independent primary press release surfaced.
