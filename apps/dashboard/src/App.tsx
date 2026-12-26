import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  ChevronRight,
  KeyRound,
  Moon,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  BILLING_TIERS,
  buildDemoBundle,
  loadDashboardBundle,
  type BotInspectionRow,
  type DashboardBundle,
} from './data/model';
import { OperatorBreakdownChart, TrafficTrendChart } from './components/TrafficCharts';
import { PolicyStudioPanel } from './components/PolicyStudioPanel';
import { BadgeSnippetPanel } from './components/BadgeSnippetPanel';

type NavView = 'overview' | 'bots' | 'policy' | 'billing';

const NAV_ITEMS: { id: NavView; label: string; icon: typeof Activity }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'bots', label: 'Bots & Spoofers', icon: Bot },
  { id: 'policy', label: 'Policy & RSL', icon: SlidersHorizontal },
  { id: 'billing', label: 'Keys & Billing', icon: KeyRound },
];

function StatusPill({ status }: { status: BotInspectionRow['verificationStatus'] }) {
  if (status === 'Spoofed / Unverified UA') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300">
        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
        Spoofed UA
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
      {status === 'Signature-Agent Verified' ? 'Signed' : 'CIDR Verified'}
    </span>
  );
}

export function App() {
  const [view, setView] = useState<NavView>('overview');
  const [bundle, setBundle] = useState<DashboardBundle>(() => buildDemoBundle());
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
  );
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'spoofed'>('all');
  const [selectedBot, setSelectedBot] = useState<BotInspectionRow | null>(null);

  useEffect(() => {
    let active = true;
    void loadDashboardBundle().then((next) => {
      if (active) setBundle(next);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedBot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedBot(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBot]);

  function toggleTheme() {
    setIsDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      try {
        localStorage.setItem('atg-theme', next ? 'dark' : 'light');
      } catch {
        // Ignore storage errors in restricted contexts
      }
      return next;
    });
  }

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bundle.rows.filter((row) => {
      if (statusFilter === 'spoofed' && row.verificationStatus !== 'Spoofed / Unverified UA') {
        return false;
      }
      if (statusFilter === 'verified' && row.verificationStatus === 'Spoofed / Unverified UA') {
        return false;
      }
      if (!q) return true;
      return (
        row.token.toLowerCase().includes(q) ||
        row.operator.toLowerCase().includes(q) ||
        row.asnOrg.toLowerCase().includes(q)
      );
    });
  }, [bundle.rows, query, statusFilter]);

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === view)?.label ?? 'Overview';

  return (
    <div className="min-h-screen flex bg-slate-50/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 px-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white dark:bg-blue-600">
            AG
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              AI Traffic Gravity
            </p>
            <p className="truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
              {bundle.mode === 'live' ? 'Live Control Plane' : 'Demo Preview Mode'}
            </p>
          </div>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-blue-600 dark:text-blue-400' : ''}`}
                  aria-hidden="true"
                />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <p className="font-medium text-slate-700 dark:text-slate-300">Zero-PII Edge Mode</p>
          <p>Daily-salted hashes only. No raw IPs or cookies stored.</p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-6">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Edge Console</span>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
            <h1 className="truncate font-semibold text-slate-900 dark:text-slate-100">
              {activeNavLabel}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex md:hidden items-center gap-1">
              {NAV_ITEMS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  className={`rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ${
                    view === id
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label.split(' ')[0]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-[1280px] p-6 space-y-6">
          {view === 'overview' && (
            <>
              <section
                aria-label="Key telemetry metrics"
                className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              >
                {[
                  {
                    label: 'Total AI Bot Hits',
                    value: bundle.metrics.totalBotHits.toLocaleString(),
                    meta: `Window: ${bundle.metrics.range}`,
                  },
                  {
                    label: 'Verified Ratio',
                    value: `${bundle.metrics.verifiedPct.toFixed(1)}%`,
                    meta: 'CIDR + Signature-Agent',
                  },
                  {
                    label: 'Spoofed Attempts',
                    value: bundle.metrics.spoofedHits.toLocaleString(),
                    meta: 'Untrusted IP / ASN',
                  },
                  {
                    label: 'Crawl-to-Refer Ratio',
                    value:
                      bundle.metrics.crawlToReferRatio !== null
                        ? `${bundle.metrics.crawlToReferRatio.toFixed(1)}:1`
                        : '—',
                    meta: `${bundle.metrics.humanAiReferrals.toLocaleString()} human referrals`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
                  >
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {kpi.label}
                    </p>
                    <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                      {kpi.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.meta}</p>
                  </div>
                ))}
              </section>

              <section className="grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Traffic &amp; Verification Trend
                    </h2>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      14d rolling
                    </span>
                  </div>
                  <TrafficTrendChart data={bundle.trend} isDark={isDark} />
                </div>

                <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Operator Breakdown
                    </h2>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      Hits by provider
                    </span>
                  </div>
                  <OperatorBreakdownChart engines={bundle.metrics.byEngine} isDark={isDark} />
                </div>
              </section>
            </>
          )}

          {(view === 'overview' || view === 'bots') && (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Verified Bots &amp; Spoofers ({filteredRows.length})
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Filter token or ASN..."
                      className="w-48 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                    />
                  </div>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                    {(['all', 'verified', 'spoofed'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                          statusFilter === tab
                            ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Crawler Token</th>
                      <th className="px-4 py-2.5 font-medium">Operator</th>
                      <th className="px-4 py-2.5 font-medium">Verification</th>
                      <th className="px-4 py-2.5 font-medium text-right">Verified Hits</th>
                      <th className="px-4 py-2.5 font-medium text-right">Spoofed</th>
                      <th className="px-4 py-2.5 font-medium text-right">Referrals</th>
                      <th className="px-5 py-2.5 font-medium text-right">Last Seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredRows.map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => setSelectedBot(row)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        <td className="px-5 py-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {row.token}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {row.operator}
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill status={row.verificationStatus} />
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {row.verifiedHits.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                          {row.spoofedHits.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {row.humanReferrals.toLocaleString()}
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-slate-500 dark:text-slate-400">
                          {row.lastSeen}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {view === 'overview' && (
            <BadgeSnippetPanel
              domain="aitrafficgravity.com"
              verifiedHits={bundle.metrics.byEngine.reduce((sum, e) => sum + e.verifiedCrawls, 0)}
              verifiedPct={bundle.metrics.verifiedPct}
            />
          )}

          {view === 'policy' && <PolicyStudioPanel />}

          {view === 'billing' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Ingestion API Keys (SHA-256 hashed at rest)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Raw keys are shown once on creation and never stored in Postgres or logs.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="px-5 py-2.5 font-medium">Label</th>
                        <th className="px-4 py-2.5 font-medium">Prefix</th>
                        <th className="px-4 py-2.5 font-medium">Stored Digest</th>
                        <th className="px-4 py-2.5 font-medium">Property</th>
                        <th className="px-4 py-2.5 font-medium">Status</th>
                        <th className="px-5 py-2.5 font-medium text-right">Last Used</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {bundle.apiKeys.length === 0 ? (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-5 py-6 text-center text-xs text-slate-500 dark:text-slate-400"
                          >
                            Connected to live /v1/metrics — manage ingestion keys via the authenticated control plane API.
                          </td>
                        </tr>
                      ) : (
                        bundle.apiKeys.map((k) => (
                          <tr key={k.id}>
                            <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                              {k.label}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                              {k.prefix}…
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-500 dark:text-slate-400">
                              {k.hashPreview}
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                              {k.siteDomain}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  k.status === 'Active'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {k.status}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-right font-mono text-slate-500 dark:text-slate-400">
                              {k.lastUsed}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="space-y-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Self-Host &amp; Cloud Plans (USD · Polar.sh MoR)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Open-core AGPLv3 self-hosting is free forever via{' '}
                    <code className="text-[11px]">infra/docker-compose.yml</code>.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {BILLING_TIERS.map((tier) => (
                    <div
                      key={tier.id}
                      className={`flex flex-col rounded-xl border p-4 bg-white dark:bg-slate-900 ${
                        tier.current
                          ? 'border-blue-600 dark:border-blue-500'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {tier.name}
                        </p>
                        {tier.current && (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {tier.priceLabel}
                        <span className="text-xs font-normal text-slate-500">{tier.cadence}</span>
                      </p>
                      <p className="mt-1 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {tier.eventsLabel}
                      </p>
                      <ul className="mt-3 flex-1 space-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                        {tier.highlights.map((h) => (
                          <li key={h}>· {h}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Inspection Drawer */}
      {selectedBot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Inspection details for ${selectedBot.token}`}
          className="fixed inset-0 z-40 flex justify-end bg-slate-950/25 backdrop-blur-[1px]"
          onClick={() => setSelectedBot(null)}
        >
          <div
            className="h-full w-full max-w-md border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <p className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                  {selectedBot.token}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {selectedBot.operator} · {selectedBot.intent}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close inspection drawer"
                onClick={() => setSelectedBot(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="space-y-3 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Verification Status</dt>
                <dd>
                  <StatusPill status={selectedBot.verificationStatus} />
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">ASN Organization</dt>
                <dd className="font-mono text-right text-slate-900 dark:text-slate-100">
                  {selectedBot.asnOrg}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Matched Prefix</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100">
                  {selectedBot.matchedCidr}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Web Bot Auth (Ed25519)</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100">
                  {selectedBot.signatureAgent ? 'Supported' : 'IP/CIDR only'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Avg HTTP Status</dt>
                <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedBot.avgStatus}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
