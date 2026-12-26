import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Download, RotateCcw } from 'lucide-react';
import { BOT_REGISTRY, DEFAULT_POLICY_ACTIONS } from '@aitrafficgravity/bot-registry';
import {
  POLICY_EXPORT_META,
  generateCloudflareWaf,
  generateNginxConfig,
  generateRobotsTxt,
  generateRslLicenseXml,
  hasGooglebotBlockWarning,
  type PolicyExportFormat,
} from '@aitrafficgravity/policy';
import type { PolicyAction, PolicyConfig } from '@aitrafficgravity/shared-types';

const ACTION_OPTIONS: { value: PolicyAction; label: string }[] = [
  { value: 'allow', label: 'Allow' },
  { value: 'rate-limit', label: 'Rate Limit' },
  { value: 'rsl-paid', label: 'RSL Paid' },
  { value: 'block', label: 'Block' },
];

export function PolicyStudioPanel() {
  const [domain, setDomain] = useState('aitrafficgravity.com');
  const [rslRate, setRslRate] = useState(2.5);
  const [blockSpoofers, setBlockSpoofers] = useState(true);
  const [serveMarkdown, setServeMarkdown] = useState(false);
  const [actions, setActions] = useState<Record<string, PolicyAction>>(() => ({
    ...DEFAULT_POLICY_ACTIONS,
  }));
  const [activeTab, setActiveTab] = useState<PolicyExportFormat>('robots');
  const [copied, setCopied] = useState(false);

  const config: PolicyConfig = useMemo(
    () => ({
      domain: domain.trim() || 'example.com',
      rslRatePer1kUsd: rslRate,
      blockSpoofers,
      serveMarkdownToRetrieval: serveMarkdown,
      actions,
    }),
    [domain, rslRate, blockSpoofers, serveMarkdown, actions],
  );

  const output = useMemo(() => {
    switch (activeTab) {
      case 'robots':
        return generateRobotsTxt(config);
      case 'cloudflare':
        return generateCloudflareWaf(config);
      case 'nginx':
        return generateNginxConfig(config);
      case 'rsl':
        return generateRslLicenseXml(config);
    }
  }, [activeTab, config]);

  const googleWarning = hasGooglebotBlockWarning(config);

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  function downloadOutput() {
    const meta = POLICY_EXPORT_META[activeTab];
    const blob = new Blob([output], { type: meta.mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = meta.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Policy &amp; RSL Studio
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Single-source exports powered by <code className="text-xs">@aitrafficgravity/policy</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setActions({ ...DEFAULT_POLICY_ACTIONS });
            setBlockSpoofers(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Recommended
        </button>
      </div>

      {googleWarning && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-sm text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Googlebot is set to Block.</strong> Blocking Core Search can remove your domain
            from organic Google Search results.
          </span>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-7 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div>
              <label
                htmlFor="spa-policy-domain"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Target Domain
              </label>
              <input
                id="spa-policy-domain"
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>
            <div>
              <label
                htmlFor="spa-rsl-rate"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                RSL Rate (USD / 1K fetches)
              </label>
              <input
                id="spa-rsl-rate"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={rslRate}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setRslRate(Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={blockSpoofers}
                onChange={(e) => setBlockSpoofers(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Block spoofed retrieval user agents in WAF
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={serveMarkdown}
                onChange={(e) => setServeMarkdown(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Add Edge Markdown hint to Nginx config
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              Crawler Policy Matrix ({BOT_REGISTRY.length} official tokens)
            </div>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {BOT_REGISTRY.map((bot) => {
                const current = actions[bot.id] ?? bot.defaultPolicy;
                return (
                  <li
                    key={bot.id}
                    className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {bot.token}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {bot.operator} · {bot.intent}
                      </p>
                    </div>
                    <div
                      role="group"
                      aria-label={`Policy action for ${bot.token}`}
                      className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 shrink-0"
                    >
                      {ACTION_OPTIONS.map((opt) => {
                        const selected = current === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setActions((prev) => ({ ...prev, [bot.id]: opt.value }))}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                              selected
                                ? opt.value === 'block'
                                  ? 'bg-red-600 text-white'
                                  : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <div className="xl:col-span-5 xl:sticky xl:top-20">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2">
              <div
                role="tablist"
                aria-label="Policy export formats"
                className="flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1"
              >
                {(Object.keys(POLICY_EXPORT_META) as PolicyExportFormat[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === id}
                    onClick={() => setActiveTab(id)}
                    className={`rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap ${
                      activeTab === id
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {POLICY_EXPORT_META[id].label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void copyOutput()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={downloadOutput}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Download
                </button>
              </div>
            </div>
            <pre className="max-h-[540px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              <code>{output}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
