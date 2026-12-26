'use client';

import { useState } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';
import { safeBadgeOrigin, sanitizeBadgeDomain } from '@aitrafficgravity/attribution';

type BadgeStyle = 'flat' | 'outline';

export function BadgeSnippetCard({
  domain = 'aitrafficgravity.com',
  origin = 'https://aitrafficgravity.com',
  badgeWidth = 277,
}: {
  domain?: string;
  origin?: string;
  badgeWidth?: number;
}) {
  const [style, setStyle] = useState<BadgeStyle>('flat');
  const [copiedKey, setCopiedKey] = useState<'md' | 'html' | null>(null);

  const safeDomain = sanitizeBadgeDomain(domain) ?? 'aitrafficgravity.com';
  const safeOrigin = safeBadgeOrigin(origin);
  const safeWidth = Number.isFinite(badgeWidth) && badgeWidth > 0 ? Math.round(badgeWidth) : 277;
  const previewSrc = `/api/badge?domain=${encodeURIComponent(safeDomain)}&style=${style}`;
  const publicBadgeUrl = `${safeOrigin}/api/badge?domain=${encodeURIComponent(safeDomain)}&style=${style}`;
  const livePageUrl = `${safeOrigin}/live`;

  const markdownSnippet = `[![Verified AI Bots](${publicBadgeUrl})](${livePageUrl})`;
  const htmlSnippet = `<a href="${livePageUrl}" rel="noopener noreferrer"><img src="${publicBadgeUrl}" alt="Verified AI Bots on ${safeDomain}" width="${safeWidth}" height="24" /></a>`;

  async function copySnippet(kind: 'md' | 'html', value: string) {
    try {
      await navigator.clipboard.writeText(value);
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
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            Embeddable Verified-Bot SVG Badge
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Pure XML-escaped SVG (<code className="font-mono text-[11px]">image/svg+xml</code>) cached for 5 min with zero scripts, cookies, or external fetches.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 self-start sm:self-auto">
          {(['flat', 'outline'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={style === option}
              onClick={() => setStyle(option)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                style === option
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewSrc}
          alt={`Verified AI Bots badge for ${safeDomain}`}
          width={safeWidth}
          height={24}
          className="h-6 w-auto"
        />
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          GET {previewSrc} · max-age=300
        </span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Markdown
            </span>
            <button
              type="button"
              onClick={() => copySnippet('md', markdownSnippet)}
              aria-label="Copy Markdown badge snippet"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copiedKey === 'md' ? (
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
            <code>{markdownSnippet}</code>
          </pre>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              HTML
            </span>
            <button
              type="button"
              onClick={() => copySnippet('html', htmlSnippet)}
              aria-label="Copy HTML badge snippet"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {copiedKey === 'html' ? (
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
            <code>{htmlSnippet}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
