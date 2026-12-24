'use client';

import { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { BOT_REGISTRY } from '@/lib/bot-registry';
import type { BotIntent } from '@/lib/schemas';

const INTENT_FILTERS: ('All' | BotIntent)[] = [
  'All',
  'Retrieval',
  'User-Fetch',
  'Training',
  'Core Search',
];

export function BotRegistryView() {
  const [query, setQuery] = useState('');
  const [intent, setIntent] = useState<'All' | BotIntent>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BOT_REGISTRY.filter((bot) => {
      if (intent !== 'All' && bot.intent !== intent) return false;
      if (!q) return true;
      return (
        bot.token.toLowerCase().includes(q) ||
        bot.operator.toLowerCase().includes(q) ||
        bot.asnOrg.toLowerCase().includes(q) ||
        bot.description.toLowerCase().includes(q)
      );
    });
  }, [query, intent]);

  return (
    <div className="mx-auto max-w-[1180px] px-6 py-10 space-y-8">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-6">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          MIT-licensed open registry · Official IP ranges &amp; Web Bot Auth metadata
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          AI Bot Registry
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
          Representative catalog powering the in-memory CIDR verifier. In Week 1 production, a
          daily GitHub Action refreshes these ranges directly from operator JSON feeds.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-xs w-full">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="registry-search" className="sr-only">
            Search bot registry
          </label>
          <input
            id="registry-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by token, operator, or ASN"
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {INTENT_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setIntent(f)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                intent === f
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No crawlers match your current search criteria.
          </div>
        ) : (
          filtered.map((bot) => (
            <article
              key={bot.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-mono text-base font-bold text-slate-900 dark:text-slate-100">
                    {bot.token}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {bot.operator} · {bot.intent} · {bot.asnOrg}
                  </p>
                </div>
                {bot.signatureAgentSupported && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap shrink-0">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Web Bot Auth
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {bot.description}
              </p>

              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 text-xs">
                <p className="text-slate-500 dark:text-slate-400 mb-1">Sample CIDR prefixes</p>
                <p className="font-mono text-slate-800 dark:text-slate-200">
                  {bot.sampleCidrs.join('  ·  ')}
                </p>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
