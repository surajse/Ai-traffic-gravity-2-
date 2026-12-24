import { BOT_REGISTRY, type BotRegistryEntry } from '@aitrafficgravity/bot-registry';
import type { BotIdentity } from '@aitrafficgravity/shared-types';
import { CidrMatcher } from './cidr';

export * from './cidr';
export * from './ip';
export * from './hash';
export * from './signature-agent';
export * from './ssrf';

export type BotClassification = BotIdentity;

export interface CompiledBotVerifier {
  classify(input: {
    userAgent: string;
    ip: string | null;
    signatureAgentVerified?: boolean;
  }): BotClassification;
}

/**
 * Compiles per-bot IPv4 radix trees + IPv6 prefix matchers once at edge Worker startup
 * so every request lookup runs in memory with zero heap allocations.
 */
export function createBotVerifier(
  registry: BotRegistryEntry[] = BOT_REGISTRY,
): CompiledBotVerifier {
  const compiled = registry.map((entry) => ({
    entry,
    tokenLower: entry.token.toLowerCase(),
    matcher: new CidrMatcher(entry.sampleCidrs),
  }));

  return {
    classify(input) {
      const uaLower = input.userAgent.toLowerCase();
      const found = compiled.find((item) => uaLower.includes(item.tokenLower));

      if (!found) {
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

      const { entry, matcher } = found;
      if (input.signatureAgentVerified && entry.signatureAgentSupported) {
        return {
          isKnownBot: true,
          operator: entry.operator,
          botName: entry.token,
          intent: entry.intent,
          asnOrg: entry.asnOrg,
          verificationStatus: 'Signature-Agent Verified',
          matchedCidr: 'Web Bot Auth Ed25519',
        };
      }

      if (input.ip) {
        const matchedCidr = matcher.match(input.ip);
        if (matchedCidr) {
          return {
            isKnownBot: true,
            operator: entry.operator,
            botName: entry.token,
            intent: entry.intent,
            asnOrg: entry.asnOrg,
            verificationStatus: 'IP/CIDR Verified',
            matchedCidr,
          };
        }
      }

      return {
        isKnownBot: true,
        operator: entry.operator,
        botName: entry.token,
        intent: entry.intent,
        asnOrg: null,
        verificationStatus: 'Spoofed / Unverified UA',
        matchedCidr: null,
      };
    },
  };
}

const DEFAULT_VERIFIER = createBotVerifier(BOT_REGISTRY);

export function classifyBotRequest(input: {
  userAgent: string;
  ip: string | null;
  signatureAgentVerified?: boolean;
  registry?: BotRegistryEntry[];
}): BotClassification {
  if (input.registry) {
    return createBotVerifier(input.registry).classify(input);
  }
  return DEFAULT_VERIFIER.classify(input);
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
