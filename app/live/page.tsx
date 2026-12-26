import type { Metadata } from 'next';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { LiveTransparencyView } from '@/components/live-transparency-view';

export const metadata: Metadata = {
  title: 'Live Transparency Baseline — AI Traffic Gravity',
  description:
    'Cookieless AI crawler verification metrics, spoofed user-agent counts, Dark AI sample confidence, and zero-raw-IP proof.',
};

export default function LivePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-slate-950">
      <SiteHeader />
      <main className="flex-1">
        <LiveTransparencyView mode="replay" />
      </main>
      <SiteFooter />
    </div>
  );
}
