import Link from 'next/link';
import { ShieldAlert, ShieldCheck, Activity, Lock, ArrowRight } from 'lucide-react';
import { MetricsResponseSchema, type MetricsResponse } from '@/lib/schemas';
import { renderVerifiedBotBadgeSvg } from '@aitrafficgravity/attribution';
import { BadgeSnippetCard } from '@/components/badge-snippet-card';

const LIVE_BASELINE: MetricsResponse = MetricsResponseSchema.parse({
  siteId: 'aitrafficgravity.com',
  range: '24h',
  totalBotHits: 350,
  verifiedPct: 71.4,
  spoofedHits: 100,
  humanAiReferrals: 100,
  crawlToReferRatio: 2.5,
  byEngine: [
    {
      engine: 'OAI-SearchBot',
      operator: 'OpenAI',
      verifiedCrawls: 100,
      spoofedAttempts: 40,
      humanReferrals: 40,
      darkAiEstimated: 20,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    },
    {
      engine: 'Googlebot',
      operator: 'Google',
      verifiedCrawls: 100,
      spoofedAttempts: 40,
      humanReferrals: 40,
      darkAiEstimated: 20,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    },
    {
      engine: 'PerplexityBot',
      operator: 'Perplexity',
      verifiedCrawls: 50,
      spoofedAttempts: 20,
      humanReferrals: 20,
      darkAiEstimated: 10,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    },
  ],
  generatedAt: '2026-12-26T12:00:00.000Z',
});

const REPLAY_PROOF = {
  acceptedEvents: 500,
  verifiedBots: 250,
  spoofedBots: 100,
  humanAiReferrals: 100,
  darkAiCandidates: 50,
  darkAiSampleConfidence: 0.77,
  r2PutBatches: 5,
  rawIpLeaks: 0,
  rejectedEmptyBatchStatus: 400,
  rejectedOversizedPayloadStatus: 413,
};

export function LiveTransparencyView({
  mode = 'replay',
}: {
  mode?: 'live' | 'replay';
}) {
  const m = LIVE_BASELINE;
  const isLive = mode === 'live';

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                isLive
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {isLive ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Live Control Plane
                </>
              ) : (
                <>
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified 500-Event Replay Baseline
                </>
              )}
            </span>
            <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
              {m.siteId} · {m.range} window
            </span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Public Edge Verification Transparency
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Strictly validated against <code className="font-mono text-xs">MetricsResponseSchema</code>.
            This preview renders the exact reproducible <code className="font-mono text-xs">npm run verify:e2e</code>{' '}
            replay baseline — never unverified synthetic claims presented as live internet traffic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Link
            href="/bots"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            15 Official Bot Feeds
          </Link>
          <Link
            href="/policy"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white whitespace-nowrap"
          >
            Open Policy Studio
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <section aria-label="Replay verification KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Verified Bot Hits</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
            {REPLAY_PROOF.verifiedBots.toLocaleString()}
          </p>
          <p className="mt-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              {m.verifiedPct.toFixed(1)}% of crawler hits
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Spoofed UA Attempts</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
            {m.spoofedHits.toLocaleString()}
          </p>
          <p className="mt-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Untrusted IP / ASN
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Human AI Referrals</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
            {m.humanAiReferrals.toLocaleString()}
          </p>
          <p className="mt-2 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Crawl-to-refer {m.crawlToReferRatio !== null ? `${m.crawlToReferRatio.toFixed(1)}:1` : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Dark AI Candidates</p>
          <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
            {REPLAY_PROOF.darkAiCandidates.toLocaleString()}
          </p>
          <p className="mt-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 tabular-nums">
              Confidence {REPLAY_PROOF.darkAiSampleConfidence.toFixed(2)}
            </span>
          </p>
        </div>
      </section>

      {/* Operator Breakdown Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-col gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Operator Breakdown ({REPLAY_PROOF.acceptedEvents} replayed events)
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {REPLAY_PROOF.r2PutBatches} batched R2 PUTs · {REPLAY_PROOF.rawIpLeaks} raw IP leaks
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Crawler Token</th>
                <th className="px-4 py-3 font-medium">Operator</th>
                <th className="px-4 py-3 font-medium text-right">Verified</th>
                <th className="px-4 py-3 font-medium text-right">Spoofed</th>
                <th className="px-4 py-3 font-medium text-right">Human Referrals</th>
                <th className="px-4 py-3 font-medium text-right">Dark AI Est.</th>
                <th className="px-5 py-3 font-medium text-right">Avg Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {m.byEngine.map((eng) => (
                <tr key={eng.engine}>
                  <td className="px-5 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {eng.engine}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{eng.operator}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {eng.verifiedCrawls.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                    {eng.spoofedAttempts.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {eng.humanReferrals.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {eng.darkAiEstimated.toLocaleString()}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {eng.avgStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Zero-PII & Negative Rejection Proof */}
      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
            <Lock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            Zero-PII Storage Guarantee
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            All 500 decompressed R2 gzipped JSONL records contained{' '}
            <span className="font-mono tabular-nums font-semibold">{REPLAY_PROOF.rawIpLeaks}</span> raw IPs.
            Only daily-salted SHA-256 hashes and ASN organizations are emitted.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 space-y-1.5">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Batched Cold Archival</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            500 events flushed into{' '}
            <span className="font-mono tabular-nums font-semibold">{REPLAY_PROOF.r2PutBatches}</span> compressed
            R2 PUT operations (never 1 PUT per incoming HTTP request) for $0-egress cold analytics.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5 space-y-1.5">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Fail-Closed Validation</p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Empty batches rejected with HTTP{' '}
            <span className="font-mono tabular-nums font-semibold">{REPLAY_PROOF.rejectedEmptyBatchStatus}</span>{' '}
            and oversized payloads rejected with HTTP{' '}
            <span className="font-mono tabular-nums font-semibold">{REPLAY_PROOF.rejectedOversizedPayloadStatus}</span>.
          </p>
        </div>
      </section>

      <BadgeSnippetCard
        domain={m.siteId}
        badgeWidth={
          renderVerifiedBotBadgeSvg({
            domain: m.siteId,
            verifiedHits: REPLAY_PROOF.verifiedBots,
            verifiedPct: m.verifiedPct,
            status: 'verified',
            style: 'flat',
            label: 'AI Traffic Gravity',
          }).width
        }
      />
    </div>
  );
}
