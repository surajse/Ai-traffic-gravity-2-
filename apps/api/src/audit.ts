import {
  AuditResultSchema,
  type AuditCheck,
  type AuditResult,
} from '@aitrafficgravity/shared-types';
import {
  PUBLIC_AUDIT_MAX_BYTES,
  PUBLIC_AUDIT_TIMEOUT_MS,
  isBlockedIpAddress,
  safeFetchPublicText,
  validatePublicAuditUrl,
  type SafeFetchResult,
} from '@aitrafficgravity/verifier';

export type DnsResolver = (domain: string) => Promise<string[]>;

export interface PublicAuditDeps {
  resolveAddresses?: DnsResolver;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxBytes?: number;
}

function stripHtmlToTextLength(html: string): number {
  const withoutScripts = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ');
  return withoutScripts.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length;
}

const MAX_DOH_RESPONSE_BYTES = 64 * 1024;

async function queryDohType(
  domain: string,
  type: 'A' | 'AAAA',
  fetchImpl: typeof fetch,
): Promise<string[]> {
  const dohUrl = new URL('https://cloudflare-dns.com/dns-query');
  dohUrl.searchParams.set('name', domain);
  dohUrl.searchParams.set('type', type);

  const res = await fetchImpl(dohUrl.href, {
    method: 'GET',
    redirect: 'manual',
    signal: AbortSignal.timeout(2500),
    headers: { accept: 'application/dns-json' },
  });
  if (res.status >= 300 && res.status < 400) {
    throw new Error(`DoH redirect (${res.status}) rejected.`);
  }
  if (!res.ok) {
    throw new Error(`DoH query failed with HTTP ${res.status}.`);
  }

  const reader = res.body?.getReader();
  let text = '';
  if (reader) {
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > MAX_DOH_RESPONSE_BYTES) {
        await reader.cancel();
        throw new Error('DoH response exceeded 64 KB safety cap.');
      }
      chunks.push(value);
    }
    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    text = new TextDecoder('utf-8', { fatal: false }).decode(combined);
  } else {
    text = await res.text();
    if (text.length > MAX_DOH_RESPONSE_BYTES) {
      throw new Error('DoH response exceeded 64 KB safety cap.');
    }
  }

  const data = JSON.parse(text) as { Answer?: Array<{ type?: number; data?: string }> };
  const expectedCode = type === 'A' ? 1 : 28;
  return (data.Answer ?? [])
    .filter((entry) => entry.type === expectedCode && typeof entry.data === 'string')
    .map((entry) => entry.data as string);
}

export function createDohResolver(fetchImpl: typeof fetch = fetch): DnsResolver {
  return async (domain: string) => {
    const [aRecords, aaaaRecords] = await Promise.all([
      queryDohType(domain, 'A', fetchImpl),
      queryDohType(domain, 'AAAA', fetchImpl),
    ]);
    return [...aRecords, ...aaaaRecords];
  };
}

export function buildAuditChecksFromResponses(input: {
  domain: string;
  auditedUrl: string;
  latencyMs: number;
  homeRes: SafeFetchResult;
  robotsRes: SafeFetchResult;
  rslRes: SafeFetchResult;
  llmsRes: SafeFetchResult;
}): AuditResult {
  const { homeRes, robotsRes, rslRes, llmsRes } = input;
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

  return AuditResultSchema.parse({
    domain: input.domain,
    auditedUrl: input.auditedUrl,
    mode: 'live',
    score,
    latencyMs: input.latencyMs,
    checkedAt: new Date().toISOString(),
    summary: `Live HTTPS audit completed for ${input.domain} in ${input.latencyMs} ms.`,
    httpStatus: homeRes.status,
    ssrTextChars,
    checks,
  });
}

export type PublicAuditOutcome =
  | { ok: true; result: AuditResult }
  | { ok: false; status: 400 | 502; error: string; code: string };

/**
 * Executes a fully hardened public HTTPS AI crawlability audit:
 * strict URL validation, DNS A/AAAA blocklist check, no redirects, 4s timeout, 512 KB cap.
 */
export async function runPublicAudit(
  rawUrl: string,
  deps: PublicAuditDeps = {},
): Promise<PublicAuditOutcome> {
  const start = Date.now();
  const validated = validatePublicAuditUrl(rawUrl);
  if (!validated.ok) {
    return { ok: false, status: 400, error: validated.reason, code: 'invalid_url' };
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const resolveAddresses = deps.resolveAddresses ?? createDohResolver(fetchImpl);
  const timeoutMs = deps.timeoutMs ?? PUBLIC_AUDIT_TIMEOUT_MS;
  const maxBytes = deps.maxBytes ?? PUBLIC_AUDIT_MAX_BYTES;

  let addresses: string[];
  try {
    addresses = await resolveAddresses(validated.domain);
  } catch {
    return {
      ok: false,
      status: 502,
      error: `DNS lookup failed for ${validated.domain}.`,
      code: 'dns_error',
    };
  }

  if (addresses.length === 0) {
    return {
      ok: false,
      status: 400,
      error: `No DNS records found for ${validated.domain}.`,
      code: 'dns_empty',
    };
  }

  if (addresses.some((ip) => isBlockedIpAddress(ip))) {
    return {
      ok: false,
      status: 400,
      error: 'Target hostname resolves to a restricted private or internal IP range.',
      code: 'blocked_ip',
    };
  }

  const fetchOpts = { fetchImpl, timeoutMs, maxBytes };
  const [homeRes, robotsRes, rslRes, llmsRes] = await Promise.all([
    safeFetchPublicText(validated.url.href, fetchOpts),
    safeFetchPublicText(`https://${validated.domain}/robots.txt`, fetchOpts),
    safeFetchPublicText(`https://${validated.domain}/license.xml`, fetchOpts),
    safeFetchPublicText(`https://${validated.domain}/llms.txt`, fetchOpts),
  ]);

  if (!homeRes.ok && homeRes.status === null && !robotsRes.ok && robotsRes.status === null) {
    return {
      ok: false,
      status: 502,
      error: `Unable to reach https://${validated.domain}/ within ${timeoutMs} ms.`,
      code: 'upstream_unreachable',
    };
  }

  const result = buildAuditChecksFromResponses({
    domain: validated.domain,
    auditedUrl: validated.url.href,
    latencyMs: Date.now() - start,
    homeRes,
    robotsRes,
    rslRes,
    llmsRes,
  });

  return { ok: true, result };
}
