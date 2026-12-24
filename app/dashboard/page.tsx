import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { DashboardView } from '@/components/dashboard-view';

export default function DashboardPage() {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50/50 dark:bg-slate-950">
      <SiteHeader />
      <main className="flex-1">
        <DashboardView />
      </main>
      <SiteFooter />
    </div>
  );
}
