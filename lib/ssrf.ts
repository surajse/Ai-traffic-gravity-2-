import { matchesCidrIpv4, parseIpv4ToInt } from './verifier';

const BLOCKED_IPV4_CIDRS = [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16', // Link-local & cloud metadata endpoint
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.0.2.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '224.0.0.0/4',
  '240.0.0.0/4',
];

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.internal',
]);

export function isBlockedIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();

  // Check IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  if (normalized.startsWith('::ffff:')) {
    const tail = normalized.slice(7);
    if (parseIpv4ToInt(tail) !== null) {
      return isBlockedIpAddress(tail);
    }
    return true;
  }

  if (normalized.includes(':')) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
    if (normalized.startsWith('ff')) return true; // Multicast
    return false;
  }

  if (parseIpv4ToInt(normalized) === null) return true;
  return BLOCKED_IPV4_CIDRS.some((cidr) => matchesCidrIpv4(normalized, cidr));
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

export function validatePublicAuditUrl(
  rawInput: string,
): ValidatedAuditTarget | RejectedAuditTarget {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, reason: 'Enter a public domain such as example.com.' };
  }

  // Reject explicit non-HTTPS schemes before normalizing bare hostnames
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(trimmed);
  if (schemeMatch && schemeMatch[1]?.toLowerCase() !== 'https') {
    return {
      ok: false,
      reason: 'Only public https:// hostnames are permitted for security.',
    };
  }
  if (/^(javascript|data|file|ftp|gopher):/i.test(trimmed)) {
    return { ok: false, reason: 'Unsupported URL scheme.' };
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

  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { ok: false, reason: 'Local and internal hostnames cannot be audited.' };
  }

  // Direct IP literals are blocked if private/loopback/metadata; also disallow raw IPs to force public DNS hostnames
  if (parseIpv4ToInt(hostname) !== null || hostname.includes(':')) {
    if (isBlockedIpAddress(hostname)) {
      return { ok: false, reason: 'Private, loopback, and metadata IP addresses are blocked.' };
    }
    return { ok: false, reason: 'Provide a public domain name instead of a raw IP address.' };
  }

  if (!hostname.includes('.') || hostname.startsWith('.') || hostname.endsWith('.')) {
    return { ok: false, reason: 'Enter a fully qualified public domain (e.g., acme.com).' };
  }

  return {
    ok: true,
    domain: hostname,
    url: new URL(`https://${hostname}/`),
  };
}
