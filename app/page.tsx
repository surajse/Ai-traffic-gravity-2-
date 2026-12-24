import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { AuditWorkbench } from '@/components/audit-workbench';
import { SdkInstallTabs } from '@/components/sdk-install-tabs';

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'AI Traffic Gravity',
      url: 'https://aitrafficgravity.com',
    },
    {
      '@type': 'SoftwareApplication',
      name: 'AI Traffic Gravity',
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Cloudflare Workers, Next.js, Node.js, Docker',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
      description:
        'Open-source edge-native AI bot observability, verified referral attribution, and agentic policy control plane.',
    },
  ],
};

const PRICING_TIERS = [
  {
    name: 'Cloud Free',
    audience: 'For indie founders and initial testing',
    price: '$0',
    cadence: '/month',
    highlighted: false,
    limits: [
      '1 site · 50,000 AI events / month',
      '30-day retention & verified bot feed',
      'BYOK citation probes & instant audit',
      'AGPLv3 self-host option via Docker',
    ],
    ctaLabel: 'Open Console',
    ctaHref: '/dashboard',
  },
  {
    name: 'Cloud Pro',
    audience: 'For revenue-generating SaaS teams',
    price: '$29',
    cadence: '/month',
    highlighted: true,
    limits: [
      '3 sites · 500,000 AI events / month',
      '1-year retention & Dark AI attribution',
      '300 monthly LLM probe credits',
      'Revenue webhooks & Slack anomaly alerts',
    ],
    ctaLabel: 'Explore Pro Console',
    ctaHref: '/dashboard',
  },
  {
    name: 'Agency White-Label',
    audience: 'For SEO and GEO agencies managing clients',
    price: '$249',
    cadence: '/month',
    highlighted: false,
    limits: [
      '25 client workspaces · 10M events / month',
      'Custom CNAME domain & removed branding',
      'Client read-only links & PDF ROI reports',
      'Priority founder onboarding support',
    ],
    ctaLabel: 'Preview Policy Studio',
    ctaHref: '/policy',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-[1180px] px-6 pt-20 pb-20 text-center md:pt-28 md:pb-24">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Open-source AGPLv3 server</span>
            <span aria-hidden="true"> · </span>
            <span>MIT edge SDKs</span>
            <span aria-hidden="true"> · </span>
            <span>Cookieless telemetry</span>
          </p>

          <h1
            className="mx-auto mt-5 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-5xl lg:text-[56px] lg:leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            See which AI bots crawl your site—and which ones actually pay you.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-400 sm:text-lg">
            Edge telemetry for ChatGPT, Claude, Perplexity, and Gemini. Verify real crawler
            identity in memory, separate spoofed scrapers from human referrals, and export WAF or
            RSL policies in minutes.
          </p>

          <div className="mt-10">
            <AuditWorkbench />
          </div>
        </section>

        {/* Preview Summary Strip */}
        <section className="border-y border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40">
          <div className="mx-auto max-w-[1180px] px-6 py-12">
            <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Edge Ingestion Overhead
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                  &lt; 1.5 ms
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Async waitUntil · p99 CPU target
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Client SDK Timeout
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                  500 ms
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Fail-open · under 150 lines MIT
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Launch Infra Cost
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                  $0 / mo
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  CF Workers, Pages, WAE, R2, Neon
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Tracked AI Crawlers
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                  15 tokens
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Official CIDR + Signature-Agent
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Capabilities Bento */}
        <section className="mx-auto max-w-[1180px] px-6 py-24">
          <div className="max-w-2xl">
            <h2
              className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
              style={{ textWrap: 'balance' }}
            >
              Built on deterministic edge logs instead of noisy prompt samples.
            </h2>
            <p className="mt-4 text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Client-side analytics miss server crawlers and drop referrer-stripped AI arrivals into
              Direct. AI Traffic Gravity verifies every bot at the edge before storing a single row.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <article className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                01. Cryptographic &amp; CIDR Verification
              </p>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                Stop trusting spoofable User-Agent strings
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400 max-w-xl">
                Every incoming AI crawler is checked in memory against published operator CIDR
                ranges and Web Bot Auth <span className="font-mono text-xs">Signature-Agent</span>{' '}
                headers using only platform-trusted IP headers. Raw IPs are salted and hashed
                daily—never written to disk.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2 border-t border-slate-200 dark:border-slate-800 pt-6 font-mono text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-800 dark:text-slate-200">OAI-SearchBot</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    Verified · Ed25519
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-800 dark:text-slate-200">GPTBot (fake UA)</span>
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    Spoofed · Blocked
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-800 dark:text-slate-200">PerplexityBot</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                    Verified · 44.208.221.0/24
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-slate-800 dark:text-slate-200">ClaudeBot (fake UA)</span>
                  <span className="text-red-700 dark:text-red-400 font-medium">
                    Spoofed · Unverified
                  </span>
                </div>
              </div>
            </article>

            <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  02. Closed-Loop Attribution
                </p>
                <h3 className="mt-3 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  Connect retrieval crawls to revenue
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Track exact crawl-to-refer ratios by engine and match user-triggered retrieval
                  timestamps to referrer-stripped human arrivals with explicit confidence scores.
                </p>
              </div>
              <Link
                href="/dashboard"
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Open Command Center
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>

            <article className="md:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  03. Edge Policy &amp; RSL Studio
                </p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                  Block training scrapers without disappearing from AI search
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Toggle policies per token and export validated <span className="font-mono text-xs">robots.txt</span>, Cloudflare WAF expressions, Nginx maps, and RSL <span className="font-mono text-xs">license.xml</span> manifests—with a built-in warning lock protecting <span className="font-mono text-xs">Googlebot</span>.
                </p>
              </div>
              <Link
                href="/policy"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
              >
                Launch Policy Studio
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
          </div>
        </section>

        {/* 5-Minute Install Switcher */}
        <section className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40">
          <div className="mx-auto max-w-[1180px] px-6 py-24">
            <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <h2
                  className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100"
                  style={{ textWrap: 'balance' }}
                >
                  Install in five minutes with zero risk to your origin.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  Every client SDK is MIT-licensed, under 150 lines, non-blocking, and wrapped in a
                  500 ms abort timeout. If ingestion ever slows down, your site serves normally.
                </p>
                <div className="mt-6">
                  <Link
                    href="/bots"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Browse open bot registry
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
              <div className="lg:col-span-7">
                <SdkInstallTabs />
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Pricing */}
        <section id="pricing" className="mx-auto max-w-[1180px] px-6 py-24">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Transparent self-serve pricing.
            </h2>
            <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
              No opaque credit traps or mandatory sales calls. Self-host free forever under AGPLv3,
              or use managed Cloud billed via Polar.sh.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col justify-between rounded-xl border p-8 ${
                  tier.highlighted
                    ? 'border-blue-600 bg-white dark:bg-slate-900'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                }`}
              >
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {tier.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{tier.audience}</p>
                  <div className="mt-6 flex items-baseline gap-1">
                    <span className="font-mono text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
                      {tier.price}
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">{tier.cadence}</span>
                  </div>

                  <ul className="mt-6 space-y-3 border-t border-slate-200 dark:border-slate-800 pt-6 text-sm text-slate-700 dark:text-slate-300">
                    {tier.limits.map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400"
                          aria-hidden="true"
                        />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={tier.ctaHref}
                  className={`mt-8 inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                    tier.highlighted
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {tier.ctaLabel}
                </Link>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-col gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-8 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Enterprise Self-Hosted Edition (/ee)
              </h3>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Starting at $999/month billed annually · SAML/OIDC SSO, SCIM, granular RBAC, audit
                logs, and air-gapped Ed25519 license keys.
              </p>
            </div>
            <Link
              href="/blueprint"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 whitespace-nowrap shrink-0"
            >
              Inspect Architecture
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
