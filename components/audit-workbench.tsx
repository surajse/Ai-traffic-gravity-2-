'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Search,
  XCircle,
} from 'lucide-react';
import type { AuditResult } from '@/lib/schemas';

const SAMPLE_DOMAINS = ['stripe.com', 'example.com', 'aitrafficgravity.com'];

export function AuditWorkbench() {
  const [domainInput, setDomainInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);

  async function runAudit(target: string) {
    const trimmed = target.trim();
    if (!trimmed) {
      setError('Enter a public domain name such as stripe.com.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/audit?url=${encodeURIComponent(trimmed)}`);
      const payload = (await res.json()) as AuditResult & { error?: string };
      if (!res.ok) {
        setResult(null);
        setError(payload.error ?? 'Could not audit that hostname.');
      } else {
        setResult(payload);
      }
    } catch {
      setResult(null);
      setError('Network error while contacting the audit endpoint.');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runAudit(domainInput);
  }

  return (
    <div id="audit" className="w-full max-w-2xl mx-auto">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2.5 sm:flex-row sm:items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2"
      >
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <label htmlFor="audit-domain-input" className="sr-only">
            Domain to audit
          </label>
          <input
            id="audit-domain-input"
            type="text"
            value={domainInput}
            onChange={(e) => setDomainInput(e.target.value)}
            placeholder="yourdomain.com"
            autoComplete="off"
            spellCheck={false}
            className="w-full rounded-lg bg-transparent py-2.5 pl-9 pr-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Auditing
            </>
          ) : (
            <>
              Run Free Audit
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      <div className="mt-3 flex flex-col items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <span>Try:</span>
          {SAMPLE_DOMAINS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => {
                setDomainInput(sample);
                void runAudit(sample);
              }}
              className="font-mono text-slate-700 dark:text-slate-300 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
            >
              {sample}
            </button>
          ))}
        </div>
        <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
          Or run in terminal: npx aitrafficgravity audit yourdomain.com
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-left text-sm text-red-700 dark:text-red-300"
        >
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <section
          aria-label="Audit results"
          className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-left overflow-hidden"
        >
          <div className="flex flex-col gap-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <span>{result.mode === 'live' ? 'Live HTTPS audit' : 'Preview checklist'}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{result.latencyMs} ms</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">
                  {result.ssrTextChars.toLocaleString()} SSR chars
                </span>
              </p>
              <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100 font-mono">
                {result.domain}
              </h3>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums font-mono">
                {result.score}
              </span>
              <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">/ 100</span>
            </div>
          </div>

          {result.note && (
            <div className="border-b border-slate-200 dark:border-slate-800 bg-amber-50 dark:bg-amber-950/30 px-6 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              {result.note}
            </div>
          )}

          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {result.checks.map((check) => {
              const Icon =
                check.status === 'pass'
                  ? CheckCircle2
                  : check.status === 'warn'
                    ? AlertTriangle
                    : XCircle;
              const tone =
                check.status === 'pass'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : check.status === 'warn'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-red-700 dark:text-red-400';
              const statusLabel =
                check.status === 'pass' ? 'Pass' : check.status === 'warn' ? 'Warning' : 'Fail';

              return (
                <li key={check.id} className="px-6 py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {check.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                        {check.detail}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                        {check.recommendation}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${tone}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {statusLabel}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-col gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-slate-600 dark:text-slate-400">
              Generate tailored robots.txt, WAF, and RSL rules for {result.domain}.
            </span>
            <Link
              href={`/policy?domain=${encodeURIComponent(result.domain)}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              Open Policy Studio
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
