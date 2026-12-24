import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { PolicyStudio } from '@/components/policy-studio';

export default async function PolicyPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string }>;
}) {
  const params = await searchParams;
  const safeDomain =
    typeof params.domain === 'string' && /^[a-zA-Z0-9.-]+$/.test(params.domain)
      ? params.domain
      : 'aitrafficgravity.com';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/50 dark:bg-slate-950">
      <SiteHeader />
      <main className="flex-1">
        <PolicyStudio initialDomain={safeDomain} />
      </main>
      <SiteFooter />
    </div>
  );
}
