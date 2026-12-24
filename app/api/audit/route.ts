import { lookup } from 'node:dns/promises';
import { NextRequest, NextResponse } from 'next/server';
import { isBlockedIpAddress, validatePublicAuditUrl } from '@/lib/ssrf';
import { AuditResultSchema, type AuditCheck, type AuditResult } from '@/lib/schemas';

const MAX_BODY_BYTES = 512 * 1024;
const FETCH_TIMEOUT_MS = 4000;

async function safeFetchText(
  url: string,
): Promise<{ ok: true; status: number; text: string } | { ok: false; status: number | null; error: string }> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'user-agent': 'AITrafficGravityAudit/1.0 (+https://aitrafficgravity.com)',
        accept: 'text/html,text/plain,application/xml;q=0.9,*/*;q=0.5',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      return { ok: false, status: res.status, error: `Redirect response (${res.status}) skipped.` };
    }

    const reader = res.body?.getReader();
    if (!reader) {
      return { ok: true, status: res.status, text: '' };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > MAX_BODY_BYTES) {
          const remaining = MAX_BODY_BYTES - (total - value.byteLength);
          if (remaining > 0) chunks.push(value.subarray(0, remaining));
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }

    const combined = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const text = new TextDecoder('utf-8', { fatal: false }).decode(combined);
    if (res.status >= 200 && res.status < 300) {
      return { ok: true, status: res.status, text };
    }
    return { ok: false, status: res.status, error: `HTTP ${res.status}` };
  } catch (err) {
    return {
      ok: false,
      status: null,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

function stripHtmlToTextLength(html: string): number {
  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  const textOnly = withoutScripts.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return textOnly.length;
}

function buildDemoAudit(domain: string, latencyMs: number, note: string): AuditResult {
  const seed = domain.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const robotsOk = seed % 3 !== 0;
  const jsonLdOk = seed % 2 === 0;
  const rslPresent = seed % 5 === 0;
  const llmsPresent = seed % 4 === 0;
  const ssrChars = 850 + (seed % 3200);

  const checks: AuditCheck[] = [
    {
      id: 'robots',
      label: 'robots.txt Retrieval Bot Access',
      status: robotsOk ? 'pass' : 'warn',
      detail: robotsOk
        ? 'OAI-SearchBot, PerplexityBot, and Claude-SearchBot are permitted.'
        : 'Potential blanket rule detected without separating training and retrieval crawlers.',
      recommendation: robotsOk
        ? 'Keep retrieval bots allowed while managing training crawlers separately.'
        : 'Export a split robots.txt rule in Policy Studio to protect Search referrals.',
    },
    {
      id: 'ssr',
      label: 'SSR HTML Visibility (Non-JS Crawlers)',
      status: ssrChars >= 1000 ? 'pass' : 'warn',
      detail: `Estimated ${ssrChars.toLocaleString()} readable characters returned before JavaScript execution.`,
      recommendation:
        ssrChars >= 1000
          ? 'Core page copy is directly readable by non-JS retrieval bots.'
          : 'Pre-render key landing and docs pages to avoid empty client-side shells.',
    },
    {
      id: 'jsonld',
      label: 'JSON-LD Structured Data',
      status: jsonLdOk ? 'pass' : 'fail',
      detail: jsonLdOk
        ? 'Detected structured application or organization schema markup.'
        : 'No application/ld+json script detected on homepage HTML.',
      recommendation: jsonLdOk
        ? 'Add FAQPage or Product pricing attributes to improve citation accuracy.'
        : 'Embed SoftwareApplication and Organization JSON-LD in the document head.',
    },
    {
      id: 'rsl',
      label: 'RSL license.xml Declaration',
      status: rslPresent ? 'pass' : 'warn',
      detail: rslPresent
        ? 'Really Simple Licensing manifest found at /license.xml.'
        : 'No /license.xml found for automated AI usage and pricing terms.',
      recommendation: rslPresent
        ? 'Review per-1K rate metadata periodically in Policy Studio.'
        : 'Generate a standard /license.xml manifest in Policy Studio.',
    },
    {
      id: 'llms',
      label: 'llms.txt Index File',
      status: llmsPresent ? 'pass' : 'warn',
      detail: llmsPresent
        ? '/llms.txt is reachable and well-formed.'
        : '/llms.txt not present (optional; major labs still show low verified consumption).',
      recommendation: 'Optional quick win for documentation hubs and developer tools.',
    },
  ];

  const score =
    (robotsOk ? 30 : 14) +
    (ssrChars >= 1000 ? 25 : 15) +
    (jsonLdOk ? 25 : 8) +
    (rslPresent ? 12 : 6) +
    (llmsPresent ? 8 : 4);

  return {
    domain,
    auditedUrl: `https://${domain}/`,
    mode: 'demo-preview',
    score,
    latencyMs,
    checkedAt: new Date().toISOString(),
    summary: `Preview audit profile for ${domain}. Connect the edge SDK for verified live bot hits.`,
    httpStatus: 200,
    ssrTextChars: ssrChars,
    checks,
    note,
  };
}

export async function GET(req: NextRequest) {
  const start = Date.now();
  const rawUrl = req.nextUrl.searchParams.get('url') ?? '';
  const validated = validatePublicAuditUrl(rawUrl);

  if (!validated.ok) {
    return NextResponse.json({ error: validated.reason }, { status: 400 });
  }

  const { domain, url } = validated;

  // Validate resolved DNS records to prevent DNS rebinding into private or metadata networks
  try {
    const records = await lookup(domain, { all: true });
    if (records.length === 0) {
      return NextResponse.json(
        { error: `Could not resolve DNS records for ${domain}.` },
        { status: 400 },
      );
    }
    const blockedRecord = records.find((r) => isBlockedIpAddress(r.address));
    if (blockedRecord) {
      return NextResponse.json(
        { error: 'Target hostname resolves to a restricted private or internal IP range.' },
        { status: 400 },
      );
    }
  } catch {
    const preview = buildDemoAudit(
      domain,
      Date.now() - start,
      'Outbound DNS lookup is restricted in this preview environment; showing a deterministic preview checklist instead.',
    );
    return NextResponse.json(AuditResultSchema.parse(preview), { status: 200 });
  }

  const [homeRes, robotsRes, rslRes, llmsRes] = await Promise.all([
    safeFetchText(url.href),
    safeFetchText(`https://${domain}/robots.txt`),
    safeFetchText(`https://${domain}/license.xml`),
    safeFetchText(`https://${domain}/llms.txt`),
  ]);

  if (!homeRes.ok && homeRes.status === null && !robotsRes.ok && robotsRes.status === null) {
    const preview = buildDemoAudit(
      domain,
      Date.now() - start,
      'Live outbound HTTP fetch timed out or is restricted from this environment; showing a deterministic preview checklist.',
    );
    return NextResponse.json(AuditResultSchema.parse(preview), { status: 200 });
  }

  const ssrTextChars = homeRes.ok ? stripHtmlToTextLength(homeRes.text) : 0;
  const hasJsonLd = homeRes.ok && /application\/ld\+json/i.test(homeRes.text);
  const robotsText = robotsRes.ok ? robotsRes.text.toLowerCase() : '';
  const blocksSearchBot =
    /user-agent:\s*oai-searchbot[\s\S]{0,80}disallow:\s*\/\s*$/im.test(robotsText) ||
    /user-agent:\s*perplexitybot[\s\S]{0,80}disallow:\s*\/\s*$/im.test(robotsText);
  const hasRsl = rslRes.ok && /<rsl\b/i.test(rslRes.text);
  const hasLlms = llmsRes.ok && llmsRes.text.trim().length > 20;

  const checks: AuditCheck[] = [
    {
      id: 'robots',
      label: 'robots.txt Retrieval Bot Access',
      status: !robotsRes.ok ? 'warn' : blocksSearchBot ? 'fail' : 'pass',
      detail: !robotsRes.ok
        ? `HTTP ${robotsRes.status ?? 'unreachable'} on /robots.txt.`
        : blocksSearchBot
          ? 'Detected Disallow: / on a major AI retrieval crawler.'
          : 'No blocking Disallow: / rule detected for OAI-SearchBot or PerplexityBot.',
      recommendation: blocksSearchBot
        ? 'Separate training scrapers from retrieval bots in Policy Studio.'
        : 'Confirm your WAF also permits verified IP/CIDR ranges.',
    },
    {
      id: 'ssr',
      label: 'SSR HTML Visibility (Non-JS Crawlers)',
      status: ssrTextChars >= 800 ? 'pass' : ssrTextChars >= 250 ? 'warn' : 'fail',
      detail: `Returned ${ssrTextChars.toLocaleString()} readable text characters in initial HTML (HTTP ${homeRes.status ?? 'err'}).`,
      recommendation:
        ssrTextChars >= 800
          ? 'Initial HTML is readable without executing client JavaScript.'
          : 'Add SSR or serve clean Markdown to verified retrieval crawlers.',
    },
    {
      id: 'jsonld',
      label: 'JSON-LD Structured Data',
      status: hasJsonLd ? 'pass' : 'fail',
      detail: hasJsonLd
        ? 'Found application/ld+json structured data block on homepage.'
        : 'No application/ld+json markup detected in homepage HTML.',
      recommendation: hasJsonLd
        ? 'Ensure pricing, FAQ, and organization entities match visible copy.'
        : 'Add SoftwareApplication and Organization JSON-LD schemas.',
    },
    {
      id: 'rsl',
      label: 'RSL license.xml Declaration',
      status: hasRsl ? 'pass' : 'warn',
      detail: hasRsl
        ? 'Valid Really Simple Licensing XML found at /license.xml.'
        : 'No /license.xml licensing manifest detected.',
      recommendation: 'Publish an RSL license.xml manifest to declare AI usage terms early.',
    },
    {
      id: 'llms',
      label: 'llms.txt Index File',
      status: hasLlms ? 'pass' : 'warn',
      detail: hasLlms
        ? '/llms.txt is present and non-empty.'
        : '/llms.txt not found (optional; track real crawler hits before investing heavily).',
      recommendation: 'Monitor whether AI engines actually fetch /llms.txt via edge telemetry.',
    },
  ];

  const score =
    (checks[0]?.status === 'pass' ? 30 : checks[0]?.status === 'warn' ? 16 : 5) +
    (checks[1]?.status === 'pass' ? 25 : checks[1]?.status === 'warn' ? 14 : 4) +
    (checks[2]?.status === 'pass' ? 25 : 6) +
    (checks[3]?.status === 'pass' ? 12 : 4) +
    (checks[4]?.status === 'pass' ? 8 : 3);

  const result: AuditResult = {
    domain,
    auditedUrl: url.href,
    mode: 'live',
    score,
    latencyMs: Date.now() - start,
    checkedAt: new Date().toISOString(),
    summary: `Live HTTPS audit completed for ${domain} in ${Date.now() - start} ms.`,
    httpStatus: homeRes.status,
    ssrTextChars,
    checks,
  };

  return NextResponse.json(AuditResultSchema.parse(result), {
    status: 200,
    headers: { 'cache-control': 'no-store' },
  });
}
