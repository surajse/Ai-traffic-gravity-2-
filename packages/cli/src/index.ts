import { lookup } from 'node:dns/promises';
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
} from '@aitrafficgravity/verifier';

export interface CliIo {
  stdout: (line: string) => void;
  stderr: (line: string) => void;
}

export interface CliDeps {
  io?: CliIo;
  fetchImpl?: typeof fetch;
  resolveAddresses?: (domain: string) => Promise<string[]>;
}

export interface ParsedCliArgs {
  command: 'audit';
  targetUrl: string;
  json: boolean;
}

export function parseCliArgs(argv: string[]): ParsedCliArgs | { error: string } {
  const args = [...argv];
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') {
    return { error: 'Usage: aitrafficgravity audit <https-domain> [--json]' };
  }
  const command = args.shift();
  if (command !== 'audit') {
    return { error: `Unknown command "${command}". Usage: aitrafficgravity audit <https-domain> [--json]` };
  }

  let json = false;
  const positional: string[] = [];
  for (const arg of args) {
    if (arg === '--json') {
      json = true;
    } else if (arg.startsWith('-')) {
      return { error: `Unknown flag "${arg}". Supported flags: --json` };
    } else {
      positional.push(arg);
    }
  }

  const targetUrl = positional[0];
  if (!targetUrl || positional.length > 1) {
    return { error: 'Provide exactly one public domain or https:// URL to audit.' };
  }

  return { command: 'audit', targetUrl, json };
}

function stripHtmlToTextLength(html: string): number {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim().length;
}

function formatHumanReport(result: AuditResult): string {
  const icon = (status: AuditCheck['status']) =>
    status === 'pass' ? '[PASS]' : status === 'warn' ? '[WARN]' : '[FAIL]';

  const lines = [
    `AI Traffic Gravity Audit — ${result.domain} (${result.score}/100)`,
    `URL: ${result.auditedUrl} | HTTP: ${result.httpStatus ?? 'err'} | SSR: ${result.ssrTextChars.toLocaleString()} chars | ${result.latencyMs} ms`,
    '',
    ...result.checks.map((c) => `${icon(c.status)} ${c.label}\n       ${c.detail}`),
  ];
  return lines.join('\n');
}

async function defaultResolveAddresses(domain: string): Promise<string[]> {
  const records = await lookup(domain, { all: true });
  return records.map((r) => r.address);
}

/**
 * Runs the MIT-licensed standalone `aitrafficgravity audit <url> [--json]` command.
 * Exit codes: 0 success, 1 network/fetch failure, 2 invalid usage or blocked URL.
 */
export async function runCli(argv: string[], deps: CliDeps = {}): Promise<number> {
  const io: CliIo = deps.io ?? {
    stdout: (line) => process.stdout.write(`${line}\n`),
    stderr: (line) => process.stderr.write(`${line}\n`),
  };

  const parsed = parseCliArgs(argv);
  if ('error' in parsed) {
    io.stderr(parsed.error);
    return 2;
  }

  const validated = validatePublicAuditUrl(parsed.targetUrl);
  if (!validated.ok) {
    io.stderr(`Invalid target URL: ${validated.reason}`);
    return 2;
  }

  const resolveAddresses = deps.resolveAddresses ?? defaultResolveAddresses;
  let addresses: string[];
  try {
    addresses = await resolveAddresses(validated.domain);
  } catch (err) {
    io.stderr(
      `DNS lookup failed for ${validated.domain}: ${err instanceof Error ? err.message : String(err)}`,
    );
    return 1;
  }

  if (addresses.length === 0 || addresses.some((ip) => isBlockedIpAddress(ip))) {
    io.stderr('Target hostname resolves to an empty or restricted IP range.');
    return 2;
  }

  const start = Date.now();
  const fetchOpts = {
    fetchImpl: deps.fetchImpl,
    maxBytes: PUBLIC_AUDIT_MAX_BYTES,
    timeoutMs: PUBLIC_AUDIT_TIMEOUT_MS,
    userAgent: 'AITrafficGravityCLI/0.1 (+https://aitrafficgravity.com)',
  };

  const [homeRes, robotsRes, rslRes, llmsRes] = await Promise.all([
    safeFetchPublicText(validated.url.href, fetchOpts),
    safeFetchPublicText(`https://${validated.domain}/robots.txt`, fetchOpts),
    safeFetchPublicText(`https://${validated.domain}/license.xml`, fetchOpts),
    safeFetchPublicText(`https://${validated.domain}/llms.txt`, fetchOpts),
  ]);

  if (!homeRes.ok && homeRes.status === null) {
    io.stderr(`Audit failed for ${validated.url.href}: ${homeRes.error}`);
    return 1;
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
        ? 'Separate training scrapers from retrieval bots.'
        : 'Confirm your WAF also permits verified IP/CIDR ranges.',
    },
    {
      id: 'ssr',
      label: 'SSR HTML Visibility (Non-JS Crawlers)',
      status: ssrTextChars >= 800 ? 'pass' : ssrTextChars >= 250 ? 'warn' : 'fail',
      detail: `Returned ${ssrTextChars.toLocaleString()} readable characters (HTTP ${homeRes.status ?? 'err'}).`,
      recommendation: 'Ensure primary copy is server-rendered without requiring JS.',
    },
    {
      id: 'jsonld',
      label: 'JSON-LD Structured Data',
      status: hasJsonLd ? 'pass' : 'fail',
      detail: hasJsonLd
        ? 'Found application/ld+json block on homepage.'
        : 'No application/ld+json markup detected.',
      recommendation: 'Add SoftwareApplication and Organization JSON-LD.',
    },
    {
      id: 'rsl',
      label: 'RSL license.xml Declaration',
      status: hasRsl ? 'pass' : 'warn',
      detail: hasRsl ? 'Found /license.xml manifest.' : 'No /license.xml manifest detected.',
      recommendation: 'Publish an RSL license.xml manifest to declare AI usage terms.',
    },
    {
      id: 'llms',
      label: 'llms.txt Index File',
      status: hasLlms ? 'pass' : 'warn',
      detail: hasLlms ? '/llms.txt is present.' : '/llms.txt not found (optional).',
      recommendation: 'Monitor real crawler demand before expanding /llms.txt.',
    },
  ];

  const score =
    (checks[0]?.status === 'pass' ? 30 : checks[0]?.status === 'warn' ? 16 : 5) +
    (checks[1]?.status === 'pass' ? 25 : checks[1]?.status === 'warn' ? 14 : 4) +
    (checks[2]?.status === 'pass' ? 25 : 6) +
    (checks[3]?.status === 'pass' ? 12 : 4) +
    (checks[4]?.status === 'pass' ? 8 : 3);

  const latencyMs = Date.now() - start;
  const result = AuditResultSchema.parse({
    domain: validated.domain,
    auditedUrl: validated.url.href,
    mode: 'live',
    score,
    latencyMs,
    checkedAt: new Date().toISOString(),
    summary: `Live HTTPS audit completed for ${validated.domain} in ${latencyMs} ms.`,
    httpStatus: homeRes.status,
    ssrTextChars,
    checks,
  });

  if (parsed.json) {
    io.stdout(JSON.stringify(result, null, 2));
  } else {
    io.stdout(formatHumanReport(result));
  }
  return 0;
}
