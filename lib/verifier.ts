import { BOT_REGISTRY, type BotRegistryEntry } from './bot-registry';
import type { BotIntent, VerificationStatus } from './schemas';

export function parseIpv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

export function matchesCidrIpv4(ip: string, cidr: string): boolean {
  const [networkStr, prefixStr] = cidr.split('/');
  if (!networkStr || prefixStr === undefined || !/^\d{1,2}$/.test(prefixStr)) {
    return false;
  }
  const prefix = Number(prefixStr);
  if (prefix < 0 || prefix > 32) return false;

  const ipInt = parseIpv4ToInt(ip);
  const netInt = parseIpv4ToInt(networkStr);
  if (ipInt === null || netInt === null) return false;

  if (prefix === 0) return true;
  const mask = (~((1 << (32 - prefix)) - 1)) >>> 0;
  return (ipInt & mask) === (netInt & mask);
}

/**
 * Extracts a client IP strictly from platform-trusted headers only.
 * Never inspects spoofable forwarded header chains.
 */
export function getTrustedClientIp(
  headers: Headers | Record<string, string | undefined>,
): string | null {
  const read = (key: string): string | undefined => {
    if (headers instanceof Headers) return headers.get(key) ?? undefined;
    return headers[key] ?? headers[key.toLowerCase()];
  };

  const candidates = [
    read('cf-connecting-ip'),
    read('x-vercel-forwarded-for'),
    read('fly-client-ip'),
  ];

  for (const raw of candidates) {
    if (!raw) continue;
    const first = raw.split(',')[0]?.trim();
    if (first && (parseIpv4ToInt(first) !== null || first.includes(':'))) {
      return first;
    }
  }
  return null;
}

export interface BotClassification {
  isKnownBot: boolean;
  operator: string;
  botName: string;
  intent: BotIntent | null;
  asnOrg: string | null;
  verificationStatus: VerificationStatus | 'Not a Bot';
  matchedCidr: string | null;
}

export function classifyBotRequest(input: {
  userAgent: string;
  ip: string | null;
  signatureAgentVerified?: boolean;
  registry?: BotRegistryEntry[];
}): BotClassification {
  const registry = input.registry ?? BOT_REGISTRY;
  const uaLower = input.userAgent.toLowerCase();

  const matched = registry.find((entry) => uaLower.includes(entry.token.toLowerCase()));
  if (!matched) {
    return {
      isKnownBot: false,
      operator: 'Unknown',
      botName: 'Human / Other Client',
      intent: null,
      asnOrg: null,
      verificationStatus: 'Not a Bot',
      matchedCidr: null,
    };
  }

  if (input.signatureAgentVerified && matched.signatureAgentSupported) {
    return {
      isKnownBot: true,
      operator: matched.operator,
      botName: matched.token,
      intent: matched.intent,
      asnOrg: matched.asnOrg,
      verificationStatus: 'Signature-Agent Verified',
      matchedCidr: 'Web Bot Auth Ed25519',
    };
  }

  if (input.ip) {
    const matchedCidr = matched.sampleCidrs.find((cidr) => matchesCidrIpv4(input.ip!, cidr));
    if (matchedCidr) {
      return {
        isKnownBot: true,
        operator: matched.operator,
        botName: matched.token,
        intent: matched.intent,
        asnOrg: matched.asnOrg,
        verificationStatus: 'IP/CIDR Verified',
        matchedCidr,
      };
    }
  }

  return {
    isKnownBot: true,
    operator: matched.operator,
    botName: matched.token,
    intent: matched.intent,
    asnOrg: null,
    verificationStatus: 'Spoofed / Unverified UA',
    matchedCidr: null,
  };
}

/**
 * Estimates Dark AI attribution confidence by joining a recent server-side
 * user-triggered retrieval fetch to an unattributed human arrival on the same path.
 * Returns null if outside window or signal is too noisy.
 */
export function computeDarkAiConfidence(input: {
  path: string;
  secondsSinceFetch: number;
  windowSec: number;
  concurrentDirectHits: number;
}): number | null {
  if (input.secondsSinceFetch < 0 || input.secondsSinceFetch > input.windowSec) {
    return null;
  }

  const normalizedPath = input.path.split('?')[0] ?? '/';
  const isRootPath = normalizedPath === '/' || normalizedPath === '';
  const depth = normalizedPath.split('/').filter(Boolean).length;

  // Root homepage traffic has high false-positive collision risk under load
  if (isRootPath && input.concurrentDirectHits >= 10) {
    return null;
  }

  const recencyScore = Math.max(0.15, 1 - input.secondsSinceFetch / input.windowSec);
  const specificityScore = isRootPath ? 0.45 : Math.min(1, 0.72 + depth * 0.1);
  const noisePenalty = 1 / (1 + Math.max(0, input.concurrentDirectHits - 1) * 0.14);

  const raw = recencyScore * specificityScore * noisePenalty;
  if (raw < 0.25) return null;

  return Math.round(Math.min(0.92, raw) * 100) / 100;
}
