import { z } from 'zod';
import { VerificationStatusSchema } from '@aitrafficgravity/shared-types';

export * from './badge';

export const DEFAULT_ATTRIBUTION_WINDOW_SEC = 72 * 60 * 60; // 72 hours
export const DEFAULT_CONVERSION_WINDOW_SEC = 24 * 60 * 60; // 24 hours
export const DEFAULT_MIN_CONFIDENCE = 0.15;

const SafeIsoTimestampSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => Number.isFinite(Date.parse(value)), {
    message: 'Timestamp must be a valid ISO-8601 date string.',
  });

const SafePathSchema = z
  .string()
  .min(1)
  .max(2048)
  .transform((value) => normalizeContentPath(value));

/**
 * Only verified crawler identity fields are accepted — zero raw IPs, cookies, or auth tokens.
 * Unknown properties are stripped strictly by Zod.
 */
export const CrawlerHitSchema = z.object({
  botId: z.string().min(1).max(128),
  operator: z.string().min(1).max(128).optional(),
  asnOrg: z.string().min(1).max(160),
  contentPath: SafePathSchema,
  timestamp: SafeIsoTimestampSchema,
  verificationStatus: VerificationStatusSchema,
});
export type CrawlerHit = z.infer<typeof CrawlerHitSchema>;

/**
 * Unreferred / stripped-referer human landing visit without raw IP or cookie values.
 */
export const HumanVisitSchema = z.object({
  visitId: z.string().min(1).max(128),
  contentPath: SafePathSchema,
  timestamp: SafeIsoTimestampSchema,
  referer: z.string().max(1024).optional(),
  concurrentDirectHits: z.number().int().min(1).max(1_000_000).default(1),
});
export type HumanVisit = z.infer<typeof HumanVisitSchema>;

/**
 * Normalized downstream conversion event linked by opaque visitId or path window.
 */
export const ConversionEventSchema = z.object({
  conversionId: z.string().min(1).max(128),
  visitId: z.string().min(1).max(128).optional(),
  contentPath: SafePathSchema,
  timestamp: SafeIsoTimestampSchema,
  revenueUsd: z.number().finite().min(0).max(100_000_000),
  currency: z.string().regex(/^[A-Z]{3}$/).default('USD'),
});
export type ConversionEvent = z.infer<typeof ConversionEventSchema>;

export const AttributionConfigSchema = z.object({
  windowSec: z.number().int().min(60).max(30 * 24 * 3600).default(DEFAULT_ATTRIBUTION_WINDOW_SEC),
  conversionWindowSec: z.number().int().min(60).max(30 * 24 * 3600).default(DEFAULT_CONVERSION_WINDOW_SEC),
  minConfidence: z.number().finite().min(0).max(1).default(DEFAULT_MIN_CONFIDENCE),
  decayRatio: z.number().finite().min(0.1).max(2.0).default(0.45),
});
export type AttributionConfig = z.infer<typeof AttributionConfigSchema>;

export interface AttributionSignalBreakdown {
  /** Path match & specificity score in [0, 1]. */
  pathMatch: number;
  /** Strictly monotonic exponential time-decay score in [0, 1]. */
  temporalProximity: number;
  /** Operator retrieval density & cryptographic verification boost in [0, 1]. */
  operatorDensity: number;
  /** Direct-traffic noise attenuation factor in [0, 1]. */
  baselineNoiseDiscount: number;
  /** Elapsed seconds between crawler fetch and human visit. */
  secondsSinceCrawl: number;
  /** Number of verified crawler hits on this path inside the window for the operator. */
  matchingCrawlerHits: number;
}

export interface AttributedVisit {
  visitId: string;
  contentPath: string;
  operator: string;
  botId: string;
  asnOrg: string;
  verificationStatus: 'Signature-Agent Verified' | 'IP/CIDR Verified';
  confidence: number;
  breakdown: AttributionSignalBreakdown;
}

export interface ConversionAttributionShare {
  operator: string;
  botId: string;
  weight: number;
  confidence: number;
  attributedRevenueUsd: number;
}

export interface AttributedConversion {
  conversionId: string;
  contentPath: string;
  revenueUsd: number;
  currency: string;
  shares: ConversionAttributionShare[];
}

export interface AttributionResult {
  windowSec: number;
  totalVisitsEvaluated: number;
  darkAiCandidatesMatched: number;
  ignoredSpoofedHits: number;
  attributedVisits: AttributedVisit[];
  attributedConversions: AttributedConversion[];
  revenueByOperatorUsd: Record<string, number>;
}

const KNOWN_DIRECT_MARKERS = new Set(['', 'direct', 'none', '(direct)', 'unknown']);

export function normalizeContentPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return '/';
  const withoutFragment = trimmed.split('#')[0] ?? '/';
  const withoutQuery = withoutFragment.split('?')[0] ?? '/';
  const withLeadingSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  if (collapsed.length > 1 && collapsed.endsWith('/')) {
    return collapsed.slice(0, -1);
  }
  return collapsed || '/';
}

export function isUnreferredVisit(visit: Pick<HumanVisit, 'referer'>): boolean {
  const ref = (visit.referer ?? '').trim().toLowerCase();
  return KNOWN_DIRECT_MARKERS.has(ref);
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function round4(value: number): number {
  return Math.round(clamp01(value) * 10_000) / 10_000;
}

function round2(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.round(value * 100) / 100;
}

function computePathMatchScore(normalizedPath: string): number {
  if (normalizedPath === '/') return 0.55;
  const depth = normalizedPath.split('/').filter(Boolean).length;
  return clamp01(0.75 + Math.min(depth, 5) * 0.05);
}

function computeTemporalProximity(secondsSinceCrawl: number, windowSec: number, decayRatio: number): number {
  if (!Number.isFinite(secondsSinceCrawl) || secondsSinceCrawl < 0 || secondsSinceCrawl > windowSec) {
    return 0;
  }
  const tau = Math.max(60, windowSec * decayRatio);
  // Strictly non-increasing in secondsSinceCrawl and bounded in (0, 1]
  return clamp01(Math.exp(-secondsSinceCrawl / tau));
}

function computeOperatorDensity(matchingHits: number, hasSignedAgent: boolean): number {
  const count = Math.max(1, Math.floor(matchingHits));
  const base = Math.min(0.95, 0.72 + (count - 1) * 0.08);
  const signedBonus = hasSignedAgent ? 0.05 : 0;
  return clamp01(base + signedBonus);
}

function computeNoiseDiscount(concurrentDirectHits: number): number {
  const n = Number.isFinite(concurrentDirectHits) ? Math.max(1, concurrentDirectHits) : 1;
  return clamp01(1 / (1 + (n - 1) * 0.12));
}

const RESERVED_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty',
]);

function sanitizeOperatorKey(raw: string): string {
  const cleaned = raw.replace(/[\x00-\x1f\x7f]/g, '').trim().slice(0, 128);
  if (!cleaned || RESERVED_OBJECT_KEYS.has(cleaned)) return 'Unknown';
  return cleaned;
}

export function scoreDarkAiMatch(input: {
  contentPath: string;
  secondsSinceCrawl: number;
  windowSec: number;
  matchingCrawlerHits: number;
  hasSignedAgent: boolean;
  concurrentDirectHits: number;
  decayRatio?: number;
}): { confidence: number; breakdown: AttributionSignalBreakdown } {
  const normalizedPath = normalizeContentPath(input.contentPath);
  const windowSec = Number.isFinite(input.windowSec) && input.windowSec > 0
    ? input.windowSec
    : DEFAULT_ATTRIBUTION_WINDOW_SEC;
  const decayRatio = Number.isFinite(input.decayRatio) && (input.decayRatio ?? 0) > 0
    ? input.decayRatio!
    : 0.45;
  const safeSeconds = Number.isFinite(input.secondsSinceCrawl)
    ? Math.max(0, Math.round(input.secondsSinceCrawl))
    : 0;
  const safeHits = Number.isFinite(input.matchingCrawlerHits)
    ? Math.max(1, Math.floor(input.matchingCrawlerHits))
    : 1;

  const pathMatch = round4(computePathMatchScore(normalizedPath));
  const temporalProximity = round4(
    computeTemporalProximity(input.secondsSinceCrawl, windowSec, decayRatio),
  );
  const operatorDensity = round4(
    computeOperatorDensity(safeHits, input.hasSignedAgent),
  );
  const baselineNoiseDiscount = round4(computeNoiseDiscount(input.concurrentDirectHits));

  const rawConfidence = pathMatch * temporalProximity * operatorDensity * baselineNoiseDiscount;
  const confidence = round4(rawConfidence);

  return {
    confidence,
    breakdown: {
      pathMatch,
      temporalProximity,
      operatorDensity,
      baselineNoiseDiscount,
      secondsSinceCrawl: safeSeconds,
      matchingCrawlerHits: safeHits,
    },
  };
}

function deriveOperator(hit: CrawlerHit): string {
  if (hit.operator && hit.operator.trim().length > 0) {
    return sanitizeOperatorKey(hit.operator);
  }
  const botLower = hit.botId.toLowerCase();
  if (botLower.includes('oai') || botLower.includes('gpt') || botLower.includes('chatgpt')) return 'OpenAI';
  if (botLower.includes('claude')) return 'Anthropic';
  if (botLower.includes('perplexity')) return 'Perplexity';
  if (botLower.includes('google')) return 'Google';
  if (botLower.includes('apple')) return 'Apple';
  if (botLower.includes('meta')) return 'Meta';
  return sanitizeOperatorKey(hit.asnOrg);
}

function upperBoundByTs(
  hits: ReadonlyArray<{ tsMs: number }>,
  targetTsMs: number,
): number {
  let lo = 0;
  let hi = hits.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const item = hits[mid];
    if (item && item.tsMs <= targetTsMs) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Deterministic + probabilistic Dark AI attribution engine.
 * Matches verified AI crawler hits to unreferred human landing visits and downstream conversions
 * strictly within the configured window, with zero raw IPs or cookies.
 */
export function runDarkAiAttribution(input: {
  crawlerHits: readonly unknown[];
  humanVisits: readonly unknown[];
  conversions?: readonly unknown[];
  config?: Partial<AttributionConfig>;
}): AttributionResult {
  const cfg = AttributionConfigSchema.parse(input.config ?? {});
  const validCrawlerHits: Array<CrawlerHit & { tsMs: number; operatorResolved: string }> = [];
  let ignoredSpoofedHits = 0;

  for (const raw of input.crawlerHits) {
    const parsed = CrawlerHitSchema.safeParse(raw);
    if (!parsed.success) continue;
    if (parsed.data.verificationStatus === 'Spoofed / Unverified UA') {
      ignoredSpoofedHits += 1;
      continue;
    }
    validCrawlerHits.push({
      ...parsed.data,
      tsMs: Date.parse(parsed.data.timestamp),
      operatorResolved: deriveOperator(parsed.data),
    });
  }

  // Index verified hits by normalized content path sorted by tsMs ascending for bounded binary search
  const hitsByPath = new Map<string, Array<CrawlerHit & { tsMs: number; operatorResolved: string }>>();
  for (const hit of validCrawlerHits) {
    if (!Number.isFinite(hit.tsMs)) continue;
    const existing = hitsByPath.get(hit.contentPath);
    if (existing) {
      existing.push(hit);
    } else {
      hitsByPath.set(hit.contentPath, [hit]);
    }
  }
  for (const list of hitsByPath.values()) {
    list.sort((a, b) => a.tsMs - b.tsMs);
  }

  const attributedVisits: AttributedVisit[] = [];
  const bestByVisitId = new Map<string, AttributedVisit>();
  const seenVisitIds = new Set<string>();
  const attributedByPath = new Map<string, Array<AttributedVisit & { tsMs: number }>>();
  let totalVisitsEvaluated = 0;
  const windowMs = cfg.windowSec * 1000;

  for (const rawVisit of input.humanVisits) {
    const parsedVisit = HumanVisitSchema.safeParse(rawVisit);
    if (!parsedVisit.success) continue;
    const visit = parsedVisit.data;
    if (seenVisitIds.has(visit.visitId)) continue;
    seenVisitIds.add(visit.visitId);
    totalVisitsEvaluated += 1;

    if (!isUnreferredVisit(visit)) continue;

    const visitTsMs = Date.parse(visit.timestamp);
    if (!Number.isFinite(visitTsMs)) continue;
    const candidates = hitsByPath.get(visit.contentPath);
    if (!candidates || candidates.length === 0) continue;

    // Binary-search upper bound and scan backwards strictly inside [visitTsMs - windowMs, visitTsMs]
    const byOperator = new Map<string, Array<CrawlerHit & { tsMs: number; operatorResolved: string }>>();
    const endIdx = upperBoundByTs(candidates, visitTsMs);
    const minTsMs = visitTsMs - windowMs;
    for (let i = endIdx - 1; i >= 0; i--) {
      const hit = candidates[i];
      if (!hit) continue;
      if (hit.tsMs < minTsMs) break;
      const list = byOperator.get(hit.operatorResolved);
      if (list) list.push(hit);
      else byOperator.set(hit.operatorResolved, [hit]);
    }

    let bestMatch: AttributedVisit | null = null;
    for (const [operator, opHits] of byOperator.entries()) {
      // Pick the closest verified crawler hit for this operator
      let closest = opHits[0];
      if (!closest) continue;
      let hasSignedAgent = closest.verificationStatus === 'Signature-Agent Verified';
      for (let i = 1; i < opHits.length; i++) {
        const candidate = opHits[i];
        if (!candidate) continue;
        if (candidate.verificationStatus === 'Signature-Agent Verified') {
          hasSignedAgent = true;
        }
        if (candidate.tsMs > closest.tsMs) {
          closest = candidate;
        }
      }

      const secondsSinceCrawl = (visitTsMs - closest.tsMs) / 1000;
      const { confidence, breakdown } = scoreDarkAiMatch({
        contentPath: visit.contentPath,
        secondsSinceCrawl,
        windowSec: cfg.windowSec,
        matchingCrawlerHits: opHits.length,
        hasSignedAgent,
        concurrentDirectHits: visit.concurrentDirectHits,
        decayRatio: cfg.decayRatio,
      });

      if (confidence < cfg.minConfidence) continue;
      if (closest.verificationStatus === 'Spoofed / Unverified UA') continue;

      const record: AttributedVisit = {
        visitId: visit.visitId,
        contentPath: visit.contentPath,
        operator,
        botId: closest.botId,
        asnOrg: closest.asnOrg,
        verificationStatus: closest.verificationStatus,
        confidence,
        breakdown,
      };

      if (!bestMatch || record.confidence > bestMatch.confidence) {
        bestMatch = record;
      }
    }

    if (bestMatch) {
      attributedVisits.push(bestMatch);
      bestByVisitId.set(bestMatch.visitId, bestMatch);
      const list = attributedByPath.get(bestMatch.contentPath);
      const entry = { ...bestMatch, tsMs: visitTsMs };
      if (list) list.push(entry);
      else attributedByPath.set(bestMatch.contentPath, [entry]);
    }
  }

  const attributedConversions: AttributedConversion[] = [];
  const revenueByOperatorUsd = Object.create(null) as Record<string, number>;

  for (const rawConv of input.conversions ?? []) {
    const parsedConv = ConversionEventSchema.safeParse(rawConv);
    if (!parsedConv.success) continue;
    const conv = parsedConv.data;
    const convTsMs = Date.parse(conv.timestamp);

    let matchedVisits: AttributedVisit[] = [];
    if (conv.visitId) {
      const direct = bestByVisitId.get(conv.visitId);
      if (direct) matchedVisits = [direct];
    }
    if (matchedVisits.length === 0) {
      const pathMatches = attributedByPath.get(conv.contentPath) ?? [];
      matchedVisits = pathMatches.filter((m) => {
        const deltaSec = (convTsMs - m.tsMs) / 1000;
        return deltaSec >= 0 && deltaSec <= cfg.conversionWindowSec;
      });
    }

    if (matchedVisits.length === 0) continue;

    // Weight by confidence, keeping each operator aggregated once
    const opWeights = new Map<string, { botId: string; confidence: number; weightSum: number }>();
    let totalWeight = 0;
    for (const m of matchedVisits) {
      totalWeight += m.confidence;
      const existing = opWeights.get(m.operator);
      if (existing) {
        existing.weightSum += m.confidence;
        if (m.confidence > existing.confidence) {
          existing.confidence = m.confidence;
          existing.botId = m.botId;
        }
      } else {
        opWeights.set(m.operator, { botId: m.botId, confidence: m.confidence, weightSum: m.confidence });
      }
    }
    if (totalWeight <= 0) continue;

    const shares: ConversionAttributionShare[] = [];
    let allocated = 0;
    const entries = Array.from(opWeights.entries()).sort((a, b) => b[1].weightSum - a[1].weightSum);
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (!entry) continue;
      const [operator, info] = entry;
      const weight = round4(info.weightSum / totalWeight);
      const rawShare = conv.revenueUsd * (info.weightSum / totalWeight);
      // Cap rounding so cumulative attributed revenue never exceeds conversion gross revenue
      const remaining = Math.max(0, round2(conv.revenueUsd - allocated));
      const attributedRevenueUsd = Math.min(remaining, round2(rawShare));
      allocated = round2(allocated + attributedRevenueUsd);

      shares.push({
        operator,
        botId: info.botId,
        weight,
        confidence: round4(info.confidence),
        attributedRevenueUsd,
      });
      revenueByOperatorUsd[operator] = round2((revenueByOperatorUsd[operator] ?? 0) + attributedRevenueUsd);
    }

    attributedConversions.push({
      conversionId: conv.conversionId,
      contentPath: conv.contentPath,
      revenueUsd: round2(conv.revenueUsd),
      currency: conv.currency,
      shares,
    });
  }

  return {
    windowSec: cfg.windowSec,
    totalVisitsEvaluated,
    darkAiCandidatesMatched: attributedVisits.length,
    ignoredSpoofedHits,
    attributedVisits,
    attributedConversions,
    revenueByOperatorUsd,
  };
}
