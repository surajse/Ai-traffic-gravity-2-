import { matchesCidrIpv4, parseIpv4ToInt, parseIpv6ToBigInt } from './cidr';

const BLOCKED_IPV4_CIDRS = [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10', // Carrier-grade NAT
  '127.0.0.0/8', // Loopback
  '169.254.0.0/16', // Link-local & cloud metadata endpoint
  '172.16.0.0/12', // RFC 1918
  '192.0.0.0/24',
  '192.0.2.0/24', // TEST-NET-1
  '192.88.99.0/24', // 6to4 relay
  '192.168.0.0/16', // RFC 1918
  '198.18.0.0/15', // Benchmarking
  '198.51.100.0/24', // TEST-NET-2
  '203.0.113.0/24', // TEST-NET-3
  '224.0.0.0/4', // Multicast
  '240.0.0.0/4', // Reserved
] as const;

const BLOCKED_IPV6_PREFIXES: Array<{ network: bigint; mask: bigint }> = [
  { network: '::', prefix: 128 }, // Unspecified
  { network: '::1', prefix: 128 }, // Loopback
  { network: '64:ff9b::', prefix: 96 }, // NAT64 well-known prefix
  { network: '64:ff9b:1::', prefix: 48 }, // NAT64 local-use
  { network: '100::', prefix: 64 }, // Discard-only
  { network: '2001::', prefix: 32 }, // Teredo tunneling
  { network: '2001:db8::', prefix: 32 }, // Documentation
  { network: '2002::', prefix: 16 }, // 6to4
  { network: 'fc00::', prefix: 7 }, // Unique local address (fc00::/7)
  { network: 'fe80::', prefix: 10 }, // Link-local (fe80::/10)
  { network: 'fec0::', prefix: 10 }, // Deprecated site-local
  { network: 'ff00::', prefix: 8 }, // Multicast
].map(({ network, prefix }) => {
  const allOnes = (1n << 128n) - 1n;
  const mask = (allOnes << BigInt(128 - prefix)) & allOnes;
  const parsed = parseIpv6ToBigInt(network) ?? 0n;
  return { network: parsed & mask, mask };
});

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.internal',
  'metadata',
  'kubernetes.default',
  'kubernetes.default.svc',
]);

export const PUBLIC_AUDIT_MAX_BYTES = 512 * 1024;
export const PUBLIC_AUDIT_TIMEOUT_MS = 4000;

function ipv4IntToDotted(val: number): string {
  return [
    (val >>> 24) & 0xff,
    (val >>> 16) & 0xff,
    (val >>> 8) & 0xff,
    val & 0xff,
  ].join('.');
}

function isBlockedIpv4Int(ipInt: number): boolean {
  const dotted = ipv4IntToDotted(ipInt);
  return BLOCKED_IPV4_CIDRS.some((cidr) => matchesCidrIpv4(dotted, cidr));
}

function looksLikeNonCanonicalIpv4(host: string): boolean {
  // Block single-integer decimal (2130706433), hex (0x7f000001), octal (0177.0.0.1), or short-form (127.1)
  if (/^\d+$/.test(host)) return true;
  if (/^0x[0-9a-f]+$/i.test(host)) return true;
  const parts = host.split('.');
  if (parts.length >= 2 && parts.length <= 4) {
    const allNumericLike = parts.every(
      (p) => /^0x[0-9a-f]+$/i.test(p) || /^\d+$/.test(p),
    );
    if (allNumericLike) {
      if (parts.length < 4) return true;
      if (parts.some((p) => /^0x/i.test(p) || (p.length > 1 && p.startsWith('0')))) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns true if the address belongs to any loopback, private, link-local,
 * cloud metadata, multicast, reserved, NAT64, 6to4, or malformed IP range.
 */
export function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return true;

  if (normalized.includes(':')) {
    const v6Val = parseIpv6ToBigInt(normalized);
    if (v6Val === null) return true;

    // IPv4-mapped IPv6 (::ffff:0:0/96) — handles both dotted (::ffff:127.0.0.1) and hex (::ffff:7f00:1)
    const mappedShift = v6Val >> 32n;
    if (mappedShift === 0xffffn) {
      return isBlockedIpv4Int(Number(v6Val & 0xffffffffn));
    }

    // IPv4-compatible legacy IPv6 (::a.b.c.d) other than :: and ::1
    if (mappedShift === 0n) {
      return true;
    }

    for (const entry of BLOCKED_IPV6_PREFIXES) {
      if ((v6Val & entry.mask) === entry.network) {
        return true;
      }
    }
    return false;
  }

  if (looksLikeNonCanonicalIpv4(normalized)) return true;
  const v4Int = parseIpv4ToInt(normalized);
  if (v4Int === null) return true;
  return isBlockedIpv4Int(v4Int);
}

export interface ValidatedAuditTarget {
  ok: true;
  domain: string;
  url: URL;
}

export interface RejectedAuditTarget {
  ok: false;
  reason: string;
}

/**
 * Validates that a user-supplied URL resolves syntactically to a public HTTPS hostname
 * on standard port 443 without embedded credentials, control characters, or IP literals.
 */
export function validatePublicAuditUrl(
  rawInput: string,
): ValidatedAuditTarget | RejectedAuditTarget {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, reason: 'Enter a public domain such as example.com.' };
  }

  if (/[\u0000-\u001f\u007f\s\\]/.test(trimmed)) {
    return { ok: false, reason: 'URL contains unsupported whitespace or control characters.' };
  }

  // Reject explicit non-HTTPS schemes before normalizing bare hostnames
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(trimmed);
  if (schemeMatch && schemeMatch[1]?.toLowerCase() !== 'https') {
    return {
      ok: false,
      reason: 'Only public https:// hostnames are permitted for security.',
    };
  }
  if (/^(javascript|data|file|ftp|gopher|vbscript|blob):/i.test(trimmed)) {
    return { ok: false, reason: 'Unsupported URL scheme.' };
  }

  // Inspect raw authority before WHATWG URL auto-normalizes decimal/hex/octal IPs
  const withoutScheme = schemeMatch ? trimmed.slice(schemeMatch[0].length) : trimmed;
  const rawAuthority = withoutScheme.split(/[/?#]/)[0] ?? '';
  if (!rawAuthority) {
    return { ok: false, reason: 'Enter a valid public domain name (e.g., stripe.com).' };
  }
  if (rawAuthority.includes('@')) {
    return { ok: false, reason: 'URLs containing embedded credentials are not allowed.' };
  }
  let rawHostOnly: string;
  if (rawAuthority.startsWith('[')) {
    const closeIdx = rawAuthority.indexOf(']');
    if (closeIdx === -1) {
      return { ok: false, reason: 'Malformed IPv6 authority in URL.' };
    }
    rawHostOnly = rawAuthority.slice(1, closeIdx);
  } else {
    rawHostOnly = rawAuthority.split(':')[0] ?? '';
  }
  if (rawHostOnly.includes('%')) {
    return { ok: false, reason: 'Percent-encoded hostnames are not permitted.' };
  }
  const rawHostLower = rawHostOnly.toLowerCase().replace(/\.+$/, '');

  if (
    looksLikeNonCanonicalIpv4(rawHostLower) ||
    parseIpv4ToInt(rawHostLower) !== null ||
    rawHostLower.includes(':')
  ) {
    return {
      ok: false,
      reason: 'Private, loopback, metadata, and raw IP addresses are not permitted.',
    };
  }

  const candidate = schemeMatch ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, reason: 'Enter a valid public domain name (e.g., stripe.com).' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, reason: 'Only https:// URLs are allowed.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: 'URLs containing embedded credentials are not allowed.' };
  }

  if (parsed.port && parsed.port !== '443') {
    return { ok: false, reason: 'Only standard HTTPS port 443 is permitted.' };
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!hostname || hostname.endsWith('.')) {
    return { ok: false, reason: 'Enter a fully qualified public domain without a trailing dot.' };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.arpa')
  ) {
    return { ok: false, reason: 'Local and internal hostnames cannot be audited.' };
  }

  if (
    looksLikeNonCanonicalIpv4(hostname) ||
    parseIpv4ToInt(hostname) !== null ||
    hostname.includes(':')
  ) {
    return {
      ok: false,
      reason: isBlockedIpAddress(hostname)
        ? 'Private, loopback, and metadata IP addresses are blocked.'
        : 'Provide a public domain name instead of a raw IP address.',
    };
  }

  if (!hostname.includes('.') || hostname.startsWith('.')) {
    return { ok: false, reason: 'Enter a fully qualified public domain (e.g., acme.com).' };
  }

  // Enforce RFC-safe domain label characters (supports punycode xn-- labels)
  const labels = hostname.split('.');
  if (
    labels.some(
      (label) =>
        label.length === 0 ||
        label.length > 63 ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label),
    )
  ) {
    return { ok: false, reason: 'Domain name contains invalid characters.' };
  }

  return {
    ok: true,
    domain: hostname,
    url: new URL(`https://${hostname}/`),
  };
}

export type SafeFetchResult =
  | { ok: true; status: number; text: string; truncated: boolean }
  | { ok: false; status: number | null; error: string };

export interface SafeFetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  userAgent?: string;
}

/**
 * Fetches a validated public HTTPS URL with strict redirect rejection,
 * abort timeout, and streaming byte cap (Web-standard for Workers & Node 20+).
 */
export async function safeFetchPublicText(
  url: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResult> {
  const maxBytes = options.maxBytes ?? PUBLIC_AUDIT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? PUBLIC_AUDIT_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl ?? fetch;

  const validated = validatePublicAuditUrl(url);
  if (!validated.ok) {
    return { ok: false, status: null, error: validated.reason };
  }

  let safeTargetUrl: string;
  try {
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(url.trim())
      ? url.trim()
      : `https://${url.trim()}`;
    const parsedPath = new URL(candidate);
    safeTargetUrl = new URL(`${parsedPath.pathname}${parsedPath.search}`, validated.url.origin).href;
  } catch {
    safeTargetUrl = validated.url.href;
  }

  try {
    const res = await fetchImpl(safeTargetUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'user-agent':
          options.userAgent ?? 'AITrafficGravityAudit/1.0 (+https://aitrafficgravity.com)',
        accept: 'text/html,text/plain,application/xml;q=0.9,*/*;q=0.5',
      },
    });

    if (res.status >= 300 && res.status < 400) {
      return {
        ok: false,
        status: res.status,
        error: `Redirect response (${res.status}) blocked.`,
      };
    }

    const reader = res.body?.getReader();
    if (!reader) {
      if (res.status >= 200 && res.status < 300) {
        return { ok: true, status: res.status, text: '', truncated: false };
      }
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    let truncated = false;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      total += value.byteLength;
      if (total > maxBytes) {
        const remaining = maxBytes - (total - value.byteLength);
        if (remaining > 0) chunks.push(value.subarray(0, remaining));
        truncated = true;
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }

    const combined = new Uint8Array(chunks.reduce((acc, c) => acc + c.byteLength, 0));
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const text = new TextDecoder('utf-8', { fatal: false }).decode(combined);
    if (res.status >= 200 && res.status < 300) {
      return { ok: true, status: res.status, text, truncated };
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
