import { useState } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { renderVerifiedBotBadgeSvg, safeBadgeOrigin, sanitizeBadgeDomain } from '@aitrafficgravity/attribution';

type BadgeStyle = 'flat' | 'outline';

export function BadgeSnippetPanel({
  domain,
  verifiedHits,
  verifiedPct,
  apiBaseUrl = 'https://api.aitrafficgravity.com',
}: {
  domain: string;
  verifiedHits: number;
  verifiedPct: number;
  apiBaseUrl?: string;
}) {
  const [style, setStyle] = useState<BadgeStyle>('flat');
  const [copiedKey, setCopiedKey] = useState<'md' | 'html' | null>(null);

  const safeDomain = sanitizeBadgeDomain(domain) ?? 'aitrafficgravity.com';
  const safeOrigin = safeBadgeOrigin(apiBaseUrl, 'https://api.aitrafficgravity.com');
  const rendered = renderVerifiedBotBadgeSvg({
    domain: safeDomain,
    verifiedHits: Math.max(0, Math.floor(verifiedHits)),
    verifiedPct: Math.min(100, Math.max(0, verifiedPct)),
    status: verifiedHits > 0 ? 'verified' : 'monitoring',
    style,
    label: 'AI Traffic Gravity',
  });
  const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered.svg)}`;
  const badgeUrl = `${safeOrigin}/v1/public/badge/${encodeURIComponent(safeDomain)}.svg?style=${style}`;
  const markdown = `[![Verified AI Bots](${badgeUrl})](https://aitrafficgravity.com/live)`;
  const html = `<a href="https://aitrafficgravity.com/live" rel="noopener noreferrer"><img src="${badgeUrl}" alt="Verified AI Bots on ${safeDomain}" width="${rendered.width}" height="${rendered.height}" /></a>`;

  async function copy(kind: 'md' | 'html', text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(kind);
      window.setTimeout(() => setCopiedKey((prev) => (prev === kind ? null : prev)), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  return (
    <section
      aria-label="Embeddable Verified-Bot SVG Badge"
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Verified-Bot SVG Badge ({rendered.tier})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Embed live aggregate verification status in your README, docs, or footer with zero scripts or cookies.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 self-start sm:self-auto">
          {(['flat', 'outline'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={style === option}
              onClick={() => setStyle(option)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize ${
                style === option
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={dataUri}
          alt={`Verified AI Bots badge for ${safeDomain}`}
          width={rendered.width}
          height={rendered.height}
          className="h-6 w-auto"
        />
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {rendered.width}×{rendered.height}px · {verifiedHits.toLocaleString()} verified ({verifiedPct.toFixed(1)}%)
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {[
          { key: 'md' as const, label: 'Markdown', code: markdown },
          { key: 'html' as const, label: 'HTML', code: html },
        ].map((item) => (
          <div key={item.key} className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {item.label}
              </span>
              <button
                type="button"
                aria-label={`Copy ${item.label} badge snippet`}
                onClick={() => copy(item.key, item.code)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                {copiedKey === item.key ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">
              <code>{item.code}</code>
            </pre>
          </div>
        ))}
      </div>
    </section>
  );
}
