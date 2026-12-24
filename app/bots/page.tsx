import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { BotRegistryView } from '@/components/bot-registry-view';

export default function BotsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50/50 dark:bg-slate-950">
      <SiteHeader />
      <main className="flex-1">
        <BotRegistryView />
      </main>
      <SiteFooter />
    </div>
  );
}
