import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {
  DEFAULT_ATTRIBUTION_WINDOW_SEC,
  normalizeContentPath,
  runDarkAiAttribution,
  scoreDarkAiMatch,
} from './index';

test('normalizeContentPath strips query strings, fragments, and duplicate slashes', () => {
  assert.equal(normalizeContentPath('/pricing/?utm_source=x&token=secret#top'), '/pricing');
  assert.equal(normalizeContentPath('//docs///api/'), '/docs/api');
  assert.equal(normalizeContentPath('   '), '/');
  assert.equal(normalizeContentPath('/'), '/');
});

test('runDarkAiAttribution matches verified AI crawler hits to unreferred human visits & conversions', () => {
  const base = Date.parse('2026-12-26T10:00:00.000Z');
  const result = runDarkAiAttribution({
    crawlerHits: [
      {
        botId: 'OAI-SearchBot',
        operator: 'OpenAI',
        asnOrg: 'AS8075 Microsoft Corporation',
        contentPath: '/guides/edge-verification?crawl=1',
        timestamp: new Date(base).toISOString(),
        verificationStatus: 'Signature-Agent Verified',
        // Smuggled raw PII fields must be stripped and never appear in output
        rawIp: '203.0.113.42',
        cookie: 'session=secret-cookie',
        email: 'user@example.com',
      },
      {
        botId: 'GPTBot',
        operator: 'OpenAI',
        asnOrg: 'Spoofed ASN',
        contentPath: '/guides/edge-verification',
        timestamp: new Date(base + 10_000).toISOString(),
        verificationStatus: 'Spoofed / Unverified UA',
      },
    ],
    humanVisits: [
      {
        visitId: 'visit-1',
        contentPath: '/guides/edge-verification',
        timestamp: new Date(base + 90_000).toISOString(),
        referer: '',
        concurrentDirectHits: 1,
        rawIp: '198.51.100.77',
      },
      {
        visitId: 'visit-referred',
        contentPath: '/guides/edge-verification',
        timestamp: new Date(base + 60_000).toISOString(),
        referer: 'https://news.ycombinator.com/item?id=1',
        concurrentDirectHits: 1,
      },
    ],
    conversions: [
      {
        conversionId: 'conv-1',
        visitId: 'visit-1',
        contentPath: '/guides/edge-verification',
        timestamp: new Date(base + 120_000).toISOString(),
        revenueUsd: 99,
        currency: 'USD',
      },
    ],
  });

  assert.equal(result.totalVisitsEvaluated, 2);
  assert.equal(result.ignoredSpoofedHits, 1);
  assert.equal(result.darkAiCandidatesMatched, 1);

  const match = result.attributedVisits[0];
  assert.ok(match);
  assert.equal(match.visitId, 'visit-1');
  assert.equal(match.operator, 'OpenAI');
  assert.ok(match.confidence > 0.5 && match.confidence <= 1);
  assert.ok(match.breakdown.pathMatch >= 0 && match.breakdown.pathMatch <= 1);
  assert.ok(match.breakdown.temporalProximity >= 0 && match.breakdown.temporalProximity <= 1);
  assert.ok(match.breakdown.operatorDensity >= 0 && match.breakdown.operatorDensity <= 1);
  assert.ok(match.breakdown.baselineNoiseDiscount >= 0 && match.breakdown.baselineNoiseDiscount <= 1);

  assert.equal(result.attributedConversions.length, 1);
  assert.equal(result.revenueByOperatorUsd.OpenAI, 99);

  // Zero PII leakage check
  const serialized = JSON.stringify(result);
  assert.ok(!serialized.includes('203.0.113.42'));
  assert.ok(!serialized.includes('198.51.100.77'));
  assert.ok(!serialized.includes('secret-cookie'));
  assert.ok(!serialized.includes('user@example.com'));
  assert.ok(!serialized.includes('rawIp'));
});

test('runDarkAiAttribution safely handles empty, malformed, out-of-window, and negative-delta inputs', () => {
  const empty = runDarkAiAttribution({ crawlerHits: [], humanVisits: [], conversions: [] });
  assert.equal(empty.darkAiCandidatesMatched, 0);
  assert.equal(empty.ignoredSpoofedHits, 0);
  assert.deepEqual(empty.attributedConversions, []);

  const base = Date.parse('2026-12-26T10:00:00.000Z');
  const weird = runDarkAiAttribution({
    crawlerHits: [
      null,
      'bad',
      { botId: 'OAI-SearchBot', timestamp: 'not-a-date' },
      {
        botId: 'PerplexityBot',
        asnOrg: 'AS14618',
        contentPath: '/pricing',
        timestamp: new Date(base).toISOString(),
        verificationStatus: 'IP/CIDR Verified',
      },
    ],
    humanVisits: [
      undefined,
      // Visit BEFORE crawl (negative delta)
      {
        visitId: 'before-crawl',
        contentPath: '/pricing',
        timestamp: new Date(base - 10_000).toISOString(),
      },
      // Visit OUTSIDE 72h window
      {
        visitId: 'after-window',
        contentPath: '/pricing',
        timestamp: new Date(base + (DEFAULT_ATTRIBUTION_WINDOW_SEC + 10) * 1000).toISOString(),
      },
    ],
  });
  assert.equal(weird.darkAiCandidatesMatched, 0);
});

test('property: scoreDarkAiMatch is strictly bounded in [0, 1] and monotonic in temporal proximity', () => {
  fc.assert(
    fc.property(
      fc.constantFrom('/', '/pricing', '/docs/api/v1/verify', '/blog/ai-traffic-gravity'),
      fc.integer({ min: 300, max: 30 * 24 * 3600 }),
      fc.integer({ min: 0, max: 30 * 24 * 3600 }),
      fc.integer({ min: 0, max: 30 * 24 * 3600 }),
      fc.integer({ min: 1, max: 50 }),
      fc.boolean(),
      fc.integer({ min: 1, max: 500 }),
      (path, windowSec, a, b, matchingHits, hasSignedAgent, concurrentDirectHits) => {
        const clampedA = Math.min(a, windowSec);
        const clampedB = Math.min(b, windowSec);
        const closer = Math.min(clampedA, clampedB);
        const farther = Math.max(clampedA, clampedB);

        const rCloser = scoreDarkAiMatch({
          contentPath: path,
          secondsSinceCrawl: closer,
          windowSec,
          matchingCrawlerHits: matchingHits,
          hasSignedAgent,
          concurrentDirectHits,
        });
        const rFarther = scoreDarkAiMatch({
          contentPath: path,
          secondsSinceCrawl: farther,
          windowSec,
          matchingCrawlerHits: matchingHits,
          hasSignedAgent,
          concurrentDirectHits,
        });

        for (const r of [rCloser, rFarther]) {
          assert.ok(Number.isFinite(r.confidence));
          assert.ok(r.confidence >= 0 && r.confidence <= 1);
          assert.ok(r.breakdown.pathMatch >= 0 && r.breakdown.pathMatch <= 1);
          assert.ok(r.breakdown.temporalProximity >= 0 && r.breakdown.temporalProximity <= 1);
          assert.ok(r.breakdown.operatorDensity >= 0 && r.breakdown.operatorDensity <= 1);
          assert.ok(r.breakdown.baselineNoiseDiscount >= 0 && r.breakdown.baselineNoiseDiscount <= 1);
        }

        // Closer crawler hit MUST always have >= confidence than farther crawler hit
        assert.ok(
          rCloser.confidence >= rFarther.confidence,
          `Expected ${rCloser.confidence} >= ${rFarther.confidence} for ${closer}s vs ${farther}s`,
        );
      },
    ),
    { numRuns: 500 },
  );
});

test('property: attributed conversion revenue never exceeds gross revenue', () => {
  fc.assert(
    fc.property(
      fc.double({ min: 0, max: 100_000, noNaN: true, noDefaultInfinity: true }),
      fc.integer({ min: 1, max: 5 }),
      (revenueUsd, hitCount) => {
        const base = Date.parse('2026-12-26T10:00:00.000Z');
        const crawlerHits = Array.from({ length: hitCount }, (_, idx) => ({
          botId: idx % 2 === 0 ? 'OAI-SearchBot' : 'PerplexityBot',
          operator: idx % 2 === 0 ? 'OpenAI' : 'Perplexity',
          asnOrg: idx % 2 === 0 ? 'AS8075' : 'AS14618',
          contentPath: '/pricing',
          timestamp: new Date(base + idx * 1000).toISOString(),
          verificationStatus: 'IP/CIDR Verified',
        }));
        const result = runDarkAiAttribution({
          crawlerHits,
          humanVisits: [
            {
              visitId: 'v1',
              contentPath: '/pricing',
              timestamp: new Date(base + hitCount * 1000 + 30_000).toISOString(),
            },
          ],
          conversions: [
            {
              conversionId: 'c1',
              visitId: 'v1',
              contentPath: '/pricing',
              timestamp: new Date(base + hitCount * 1000 + 60_000).toISOString(),
              revenueUsd,
            },
          ],
        });
        const totalAllocated = Object.values(result.revenueByOperatorUsd).reduce((a, b) => a + b, 0);
        const grossRounded = Math.round(revenueUsd * 100) / 100;
        assert.ok(totalAllocated <= grossRounded + 1e-6);
      },
    ),
    { numRuns: 200 },
  );
});

test('hostile regression: reserved prototype keys in operator never pollute revenueByOperatorUsd', () => {
  const base = Date.parse('2026-12-26T10:00:00.000Z');
  for (const evilOp of ['__proto__', 'constructor', 'prototype', 'toString']) {
    const res = runDarkAiAttribution({
      crawlerHits: [
        {
          botId: 'OAI-SearchBot',
          operator: evilOp,
          asnOrg: 'AS8075',
          contentPath: '/pricing',
          timestamp: new Date(base).toISOString(),
          verificationStatus: 'IP/CIDR Verified',
        },
      ],
      humanVisits: [
        {
          visitId: 'v-proto',
          contentPath: '/pricing',
          timestamp: new Date(base + 30_000).toISOString(),
        },
      ],
      conversions: [
        {
          conversionId: 'c-proto',
          visitId: 'v-proto',
          contentPath: '/pricing',
          timestamp: new Date(base + 60_000).toISOString(),
          revenueUsd: 50,
        },
      ],
    });
    assert.equal(Object.getPrototypeOf(res.revenueByOperatorUsd), null, `expected null prototype for ${evilOp}`);
    assert.equal(({} as { polluted?: unknown }).polluted, undefined);
    // Must not read Object.prototype.constructor / toString as numeric base
    for (const val of Object.values(res.revenueByOperatorUsd)) {
      assert.ok(Number.isFinite(val) && val === 50, `expected finite 50 for ${evilOp}, got ${String(val)}`);
    }
  }
});

test('hostile regression: duplicate visitId does not double-count path-matched conversion and NaN inputs stay finite', () => {
  const base = Date.parse('2026-12-26T10:00:00.000Z');
  const res = runDarkAiAttribution({
    crawlerHits: [
      {
        botId: 'OAI-SearchBot',
        operator: 'OpenAI',
        asnOrg: 'AS8075',
        contentPath: '/pricing',
        timestamp: new Date(base).toISOString(),
        verificationStatus: 'IP/CIDR Verified',
      },
    ],
    humanVisits: [
      { visitId: 'dup-1', contentPath: '/pricing', timestamp: new Date(base + 10_000).toISOString() },
      { visitId: 'dup-1', contentPath: '/pricing', timestamp: new Date(base + 10_000).toISOString() },
    ],
    conversions: [
      { conversionId: 'conv-dup', contentPath: '/pricing', timestamp: new Date(base + 20_000).toISOString(), revenueUsd: 100 },
    ],
  });
  assert.equal(res.darkAiCandidatesMatched, 1, 'duplicate visitId must be deduplicated');

  const scored = scoreDarkAiMatch({
    contentPath: '/pricing',
    secondsSinceCrawl: Number.NaN,
    windowSec: 3600,
    matchingCrawlerHits: Number.NaN,
    hasSignedAgent: false,
    concurrentDirectHits: Number.NaN,
  });
  assert.ok(Number.isFinite(scored.confidence));
  assert.ok(Number.isFinite(scored.breakdown.secondsSinceCrawl));
  assert.ok(Number.isFinite(scored.breakdown.matchingCrawlerHits));
});
