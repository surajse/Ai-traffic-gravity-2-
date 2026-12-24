import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
      <div className="mx-auto max-w-[1180px] px-6 py-12">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4 text-sm">
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mb-3">
              AI Traffic Gravity
            </p>
            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed max-w-[220px]">
              Open-source edge telemetry for verified AI crawlers, referral attribution, and agentic policy control.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mb-3">Product</p>
            <ul className="space-y-2 text-slate-600 dark:text-slate-400 text-xs">
              <li><Link href="/#audit" className="hover:text-slate-900 dark:hover:text-slate-100">Instant Audit</Link></li>
              <li><Link href="/dashboard" className="hover:text-slate-900 dark:hover:text-slate-100">Command Center</Link></li>
              <li><Link href="/policy" className="hover:text-slate-900 dark:hover:text-slate-100">Policy & RSL Studio</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mb-3">Open Source</p>
            <ul className="space-y-2 text-slate-600 dark:text-slate-400 text-xs">
              <li><Link href="/bots" className="hover:text-slate-900 dark:hover:text-slate-100">Bot Registry (MIT)</Link></li>
              <li><Link href="/blueprint" className="hover:text-slate-900 dark:hover:text-slate-100">Phase 0 Architecture</Link></li>
              <li><span>AGPLv3 Server · MIT SDKs</span></li>
            </ul>
          </div>
          <div>
            <p className="font-semibold text-slate-900 dark:text-slate-100 mb-3">Privacy</p>
            <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
              Cookieless telemetry. Daily-salted IP hashes discarded after edge verification. Zero third-party trackers.
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-slate-200 dark:border-slate-800 pt-6 text-xs text-slate-500 dark:text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>aitrafficgravity.com</span>
          <span>Proprietary enterprise modules isolated under /ee</span>
        </div>
      </div>
    </footer>
  );
}
