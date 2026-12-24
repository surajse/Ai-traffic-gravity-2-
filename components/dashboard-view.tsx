'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Moon,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import {
  SAMPLE_BOT_EVENTS,
  SAMPLE_ENGINE_METRICS,
  SAMPLE_SERIES_30D,
  SAMPLE_SILENT_LEAKS,
  type BotEventRow,
} from '@/lib/telemetry-data';

type VerificationFilter = 'all' | 'verified' | 'spoofed';

function subscribeDarkMode(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function getDarkSnapshot() {
  return document.documentElement.classList.contains('dark');
}

export function DashboardView() {
  const [includeDarkAi, setIncludeDarkAi] = useState(true);
  const isDark = useSyncExternalStore(subscribeDarkMode, getDarkSnapshot, () => false);
  const [query, setQuery] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<VerificationFilter>('all');
  const [selectedEvent, setSelectedEvent] = useState<BotEventRow | null>(null);

  function toggleTheme() {
    document.documentElement.classList.toggle('dark', !isDark);
  }

  const totals = useMemo(() => {
    const verifiedCrawls = SAMPLE_ENGINE_METRICS.reduce((sum, r) => sum + r.verifiedCrawls, 0);
    const spoofed = SAMPLE_ENGINE_METRICS.reduce((sum, r) => sum + r.spoofedAttempts, 0);
    const directReferrals = SAMPLE_ENGINE_METRICS.reduce((sum, r) => sum + r.humanReferrals, 0);
    const darkAi = SAMPLE_ENGINE_METRICS.reduce((sum, r) => sum + r.darkAiEstimated, 0);
    const revenue = SAMPLE_ENGINE_METRICS.reduce((sum, r) => sum + r.attributedRevenueUsd, 0);
    const totalReferrals = includeDarkAi ? directReferrals + darkAi : directReferrals;
    const ratio = totalReferrals > 0 ? Math.round(verifiedCrawls / totalReferrals) : 0;
    return { verifiedCrawls, spoofed, directReferrals, darkAi, totalReferrals, ratio, revenue };
  }, [includeDarkAi]);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SAMPLE_BOT_EVENTS.filter((evt) => {
      if (
        verificationFilter === 'verified' &&
        evt.verificationStatus === 'Spoofed / Unverified UA'
      ) {
        return false;
      }
      if (
        verificationFilter === 'spoofed' &&
        evt.verificationStatus !== 'Spoofed / Unverified UA'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        evt.botName.toLowerCase().includes(q) ||
        evt.operator.toLowerCase().includes(q) ||
        evt.path.toLowerCase().includes(q) ||
        evt.asnOrg.toLowerCase().includes(q)
      );
    });
  }, [query, verificationFilter]);

  // SVG chart dimensions
  const chartW = 760;
  const chartH = 220;
  const padX = 64;
  const padY = 20;
  const barInnerPad = 24;
  const maxCrawls = Math.max(...SAMPLE_SERIES_30D.map((d) => d.verifiedCrawls));
  const maxRefs = Math.max(
    ...SAMPLE_SERIES_30D.map((d) => (includeDarkAi ? d.humanReferrals + d.darkAi : d.humanReferrals)),
  );
  const stepX = (chartW - (padX + barInnerPad) * 2) / Math.max(1, SAMPLE_SERIES_30D.length - 1);
  const refPoints = SAMPLE_SERIES_30D.map((pt, i) => {
    const x = padX + barInnerPad + i * stepX;
    const val = includeDarkAi ? pt.humanReferrals + pt.darkAi : pt.humanReferrals;
    const y = chartH - padY - (val / Math.max(1, maxRefs)) * (chartH - padY * 2);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-10">
      {/* Header Toolbar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>aitrafficgravity.com</span>
            <span aria-hidden="true"> · </span>
            <span>Last 30 days</span>
            <span aria-hidden="true"> · </span>
            <span>Sample preview dataset</span>
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Gravity Command Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setIncludeDarkAi((v) => !v)}
            aria-pressed={includeDarkAi}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              includeDarkAi
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {includeDarkAi ? 'Dark AI: Included' : 'Dark AI: Excluded'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                Light Mode
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Dark Mode
              </>
            )}
          </button>
        </div>
      </div>

      {/* 4 KPI Strip */}
      <section aria-label="Key telemetry metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Verified AI Bot Hits
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totals.verifiedCrawls.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
            IP/CIDR &amp; Signature-Agent
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Spoofed Bots Caught
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totals.spoofed.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-red-700 dark:text-red-400">
            Failed official operator range
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {includeDarkAi ? 'Human AI + Dark AI Visits' : 'Deterministic AI Referrals'}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totals.totalReferrals.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {includeDarkAi
              ? `${totals.directReferrals.toLocaleString()} direct + ${totals.darkAi.toLocaleString()} Dark AI`
              : `${totals.darkAi.toLocaleString()} Dark AI hidden`}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Crawl-to-Refer &amp; Revenue
          </p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {totals.ratio}:1
          </p>
          <p className="mt-1 font-mono text-xs text-blue-700 dark:text-blue-400 tabular-nums">
            ${totals.revenue.toLocaleString()} attributed
          </p>
        </div>
      </section>

      {/* Dual-Axis SVG Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Verified AI Crawls vs. Human AI Referrals
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Bars show verified bot hits; blue line tracks resulting human arrivals.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
            <span>Slate bars: Verified crawls</span>
            <span aria-hidden="true">·</span>
            <span className="text-blue-600 dark:text-blue-400 font-medium">
              Cobalt line: {includeDarkAi ? 'Referrals + Dark AI' : 'Direct referrals'}
            </span>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[540px] h-56"
            role="img"
            aria-label="30-day verified AI crawls and human referral trend chart"
          >
            {/* Horizontal grid + Y-axis labels */}
            {[0, 0.5, 1].map((pct) => {
              const y = chartH - padY - pct * (chartH - padY * 2);
              const crawlLabel = Math.round(maxCrawls * pct).toLocaleString();
              const refLabel = Math.round(maxRefs * pct).toLocaleString();
              return (
                <g key={pct}>
                  <line
                    x1={padX}
                    x2={chartW - padX}
                    y1={y}
                    y2={y}
                    className="stroke-slate-200 dark:stroke-slate-800"
                    strokeWidth="1"
                  />
                  <text
                    x={padX - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono tabular-nums"
                  >
                    {crawlLabel}
                  </text>
                  <text
                    x={chartW - padX + 6}
                    y={y + 3}
                    textAnchor="start"
                    className="fill-blue-600/80 dark:fill-blue-400/80 text-[9px] font-mono tabular-nums"
                  >
                    {refLabel}
                  </text>
                </g>
              );
            })}

            {/* Verified crawls bars */}
            {SAMPLE_SERIES_30D.map((pt, i) => {
              const x = padX + barInnerPad + i * stepX;
              const barH = (pt.verifiedCrawls / maxCrawls) * (chartH - padY * 2);
              return (
                <g key={pt.date}>
                  <rect
                    x={x - 14}
                    y={chartH - padY - barH}
                    width={28}
                    height={barH}
                    rx={4}
                    className="fill-slate-200 dark:fill-slate-700"
                  />
                  <text
                    x={x}
                    y={chartH - 4}
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                  >
                    {pt.date}
                  </text>
                </g>
              );
            })}

            {/* Human referrals line */}
            <polyline
              fill="none"
              stroke="#2563EB"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={refPoints}
            />
            {SAMPLE_SERIES_30D.map((pt, i) => {
              const x = padX + barInnerPad + i * stepX;
              const val = includeDarkAi ? pt.humanReferrals + pt.darkAi : pt.humanReferrals;
              const y = chartH - padY - (val / Math.max(1, maxRefs)) * (chartH - padY * 2);
              return (
                <circle
                  key={`dot-${pt.date}`}
                  cx={x}
                  cy={y}
                  r={3.5}
                  fill="#2563EB"
                  className="stroke-white dark:stroke-slate-900"
                  strokeWidth="1.5"
                />
              );
            })}
          </svg>
        </div>
      </section>

      {/* Engine Leaderboard Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Engine Gravity Leaderboard
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-6 py-3">AI Engine</th>
                <th className="px-4 py-3 text-right">Verified Crawls</th>
                <th className="px-4 py-3 text-right">Spoofed</th>
                <th className="px-4 py-3 text-right">Referrals</th>
                <th className="px-4 py-3 text-right">Crawl : Refer</th>
                <th className="px-4 py-3 text-right">Avg HTTP</th>
                <th className="px-6 py-3 text-right">Attributed Rev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {SAMPLE_ENGINE_METRICS.map((row) => {
                const refs = includeDarkAi
                  ? row.humanReferrals + row.darkAiEstimated
                  : row.humanReferrals;
                const ratio = refs > 0 ? Math.round(row.verifiedCrawls / refs) : 0;
                return (
                  <tr
                    key={row.engine}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-6 py-3.5">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {row.engine}
                      </span>
                      <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                        {row.operator}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {row.verifiedCrawls.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-red-700 dark:text-red-400">
                      {row.spoofedAttempts.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {refs.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {ratio}:1
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {row.avgStatus}
                    </td>
                    <td className="px-6 py-3.5 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      ${row.attributedRevenueUsd.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Verified Bot & Spoofer Inspector */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 dark:border-slate-800 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Verified Bot &amp; Spoofer Inspector
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any event to inspect CIDR match or Web Bot Auth verification proof.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <label htmlFor="bot-event-search" className="sr-only">
                Filter bot events
              </label>
              <input
                id="bot-event-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bot or path"
                className="w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(['all', 'verified', 'spoofed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setVerificationFilter(tab)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    verificationFilter === tab
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-left font-medium text-slate-500 dark:text-slate-400">
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-4 py-3">Bot Token</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Path</th>
                <th className="px-4 py-3 text-right">Status</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No bot events match your current filter.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((evt) => {
                  const isSpoofed = evt.verificationStatus === 'Spoofed / Unverified UA';
                  return (
                    <tr
                      key={evt.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-6 py-3 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {evt.timestamp}
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {evt.botName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            isSpoofed
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isSpoofed ? (
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {evt.verificationStatus}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-700 dark:text-slate-300">
                        {evt.path}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {evt.status}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(evt)}
                          className="font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Silent Leaks */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Silent Leak Diagnostics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            High-intent pages crawled frequently by retrieval bots returning errors or thin HTML.
          </p>
        </div>
        <ul className="divide-y divide-slate-200 dark:divide-slate-800">
          {SAMPLE_SILENT_LEAKS.map((leak) => (
            <li key={leak.path} className="px-6 py-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {leak.path}
                </p>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{leak.issue}</p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {leak.recommendedFix}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono tabular-nums whitespace-nowrap shrink-0">
                <span className="text-slate-500 dark:text-slate-400">
                  {leak.retrievalCrawls.toLocaleString()} crawls
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                  {leak.httpStatus >= 400 ? (
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  HTTP {leak.httpStatus}
                </span>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Inspection Drawer */}
      {selectedEvent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Verification proof for ${selectedEvent.botName}`}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSelectedEvent(null)}
        >
          <div
            className="h-full w-full max-w-md border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Event Verification Proof</p>
                <h3 className="font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
                  {selectedEvent.botName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                aria-label="Close inspection drawer"
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-6 space-y-4 text-sm">
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Verification Status</dt>
                <dd
                  className={`mt-1 font-medium ${
                    selectedEvent.verificationStatus === 'Spoofed / Unverified UA'
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {selectedEvent.verificationStatus}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Match Proof</dt>
                <dd className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200">
                  {selectedEvent.matchedProof}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">ASN Organization</dt>
                <dd className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200">
                  {selectedEvent.asnOrg}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Intent Category</dt>
                <dd className="mt-1 text-slate-800 dark:text-slate-200">{selectedEvent.intent}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500 dark:text-slate-400">Requested Path</dt>
                <dd className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200">
                  {selectedEvent.path}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">HTTP Status</dt>
                  <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedEvent.status}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Origin Latency</dt>
                  <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {selectedEvent.latencyMs} ms
                  </dd>
                </div>
              </div>
              <div className="border-t border-slate-200 dark:border-slate-800 pt-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Privacy Note: Raw client IP addresses are verified in memory and replaced with a
                  daily rotating salted SHA-256 hash prior to storage.
                </p>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
