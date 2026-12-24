import { parseIpv4ToInt, parseIpv6ToBigInt } from './cidr';

/**
 * Extracts a client IP strictly from platform-trusted edge headers only.
 * Never reads spoofable forwarded header chains.
 */
export function getTrustedClientIp(
  headers: Headers | Record<string, string | undefined>,
): string | null {
  const read = (key: string): string | undefined => {
    if (headers instanceof Headers) return headers.get(key) ?? undefined;
    const direct = headers[key];
    if (direct !== undefined) return direct;
    const lowerKey = key.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
      if (k.toLowerCase() === lowerKey) return v;
    }
    return undefined;
  };

  const candidates = [
    read('cf-connecting-ip'),
    read('x-vercel-forwarded-for'),
    read('fly-client-ip'),
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(',')[0]?.trim();
    if (!first) continue;
    if (parseIpv4ToInt(first) !== null || parseIpv6ToBigInt(first) !== null) {
      return first;
    }
  }
  return null;
}
