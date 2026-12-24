'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { SDK_SNIPPETS } from '@/lib/telemetry-data';

const TAB_KEYS = Object.keys(SDK_SNIPPETS);

export function SdkInstallTabs() {
  const [activeKey, setActiveKey] = useState<string>('cloudflare');
  const [copied, setCopied] = useState(false);

  const snippet = SDK_SNIPPETS[activeKey] ?? SDK_SNIPPETS['cloudflare'];

  async function handleCopy() {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(`${snippet.install}\n\n${snippet.code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 py-2.5">
        <div
          role="tablist"
          aria-label="SDK installation platforms"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-1"
        >
          {TAB_KEYS.map((key) => {
            const item = SDK_SNIPPETS[key];
            if (!item) return null;
            const selected = key === activeKey;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveKey(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selected
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy Snippet
            </>
          )}
        </button>
      </div>

      {snippet && (
        <div className="p-6">
          <p className="font-mono text-xs text-blue-700 dark:text-blue-400 mb-3">
            $ {snippet.install}
          </p>
          <pre className="overflow-x-auto text-xs leading-relaxed font-mono text-slate-800 dark:text-slate-200">
            <code>{snippet.code}</code>
          </pre>
        </div>
      )}
    </div>
  );
}
