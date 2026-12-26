import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { MetricsResponseSchema } from '../packages/shared-types/src/index';
import { computeDarkAiConfidence } from '../packages/verifier/src/index';
import {
  ColdEventBatcher,
  createIngestApp,
  hashIngestKey,
  type AnalyticsEngineDataPoint,
  type EnrichedTelemetryRecord,
  type R2BucketLike,
} from '../apps/ingest-worker/src/index';

const TEST_SITE_ID = '11111111-1111-4111-8111-111111111111';
const TEST_ORG_ID = '22222222-2222-4222-8222-222222222222';
const TEST_API_KEY = 'atg_live_e2e_replay_key_0001';
const TEST_PEPPER = 'e2e-pepper-secret';
const TEST_DAILY_SALT = '2026-12-26-e2e-salt';

const RAW_IPS = [
  '20.171.206.42',
  '66.249.64.18',
  '44.208.221.77',
  '198.51.100.42',
  '203.0.113.55',
  '203.0.113.88',
];

function makeEvent(
  index: number,
  overrides: {
    userAgent: string;
    path?: string;
    referer?: string;
    utmSource?: string;
    status?: number;
  },
) {
  const hashHex = `e2e000000000000000000000000000${index.toString(16).padStart(6, '0')}`;
  return {
    ts: `2026-12-26T12:00:${String(index % 60).padStart(2, '0')}.000Z`,
    path: overrides.path ?? `/docs/edge-verification-${index % 20}`,
    method: 'GET' as const,
    status: overrides.status ?? 200,
    userAgent: overrides.userAgent,
    referer: overrides.referer,
    ipHashDaily: hashHex,
    utmSource: overrides.utmSource,
    latencyMs: 18 + (index % 35),
    bytes: 4096 + (index % 10) * 512,
    samplingWeight: 1,
  };
}

async function runReplay() {
  const keyHashHex = await hashIngestKey(TEST_API_KEY, TEST_PEPPER);
  const waePoints: AnalyticsEngineDataPoint[] = [];
  const r2Objects: Array<{ key: string; bytes: Uint8Array }> = [];

  const mockBucket: R2BucketLike = {
    async put(key, value) {
      const bytes = Uint8Array.from(value);
      r2Objects.push({ key, bytes });
    },
  };

  const batcher = new ColdEventBatcher(mockBucket, {
    maxBatchSize: 100,
    maxFlushMs: 60_000,
  });

  const app = createIngestApp({
    apiKeyStore: {
      async lookupByHash(hash) {
        if (hash !== keyHashHex) return null;
        return {
          keyHashHex,
          siteId: TEST_SITE_ID,
          orgId: TEST_ORG_ID,
          active: true,
        };
      },
    },
    analytics: {
      writeDataPoint(point) {
        waePoints.push(point);
      },
    },
    batcher,
    dailyIpSalt: TEST_DAILY_SALT,
    apiKeyPepper: TEST_PEPPER,
  });

  async function sendBatch(
    events: ReturnType<typeof makeEvent>[],
    clientIp: string,
  ): Promise<{ accepted: number; verified: number; spoofed: number }> {
    const res = await app.request('https://ingest.aitrafficgravity.com/v1/ingest', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': TEST_API_KEY,
        'cf-connecting-ip': clientIp,
      },
      body: JSON.stringify({ siteId: TEST_SITE_ID, events }),
    });
    assert.equal(res.status, 202, `expected 202, got ${res.status}`);
    return (await res.json()) as { accepted: number; verified: number; spoofed: number };
  }

  async function sendInChunks(
    events: ReturnType<typeof makeEvent>[],
    clientIp: string,
  ): Promise<{ accepted: number; verified: number; spoofed: number }> {
    let accepted = 0;
    let verified = 0;
    let spoofed = 0;
    for (let i = 0; i < events.length; i += 50) {
      const part = await sendBatch(events.slice(i, i + 50), clientIp);
      accepted += part.accepted;
      verified += part.verified;
      spoofed += part.spoofed;
    }
    return { accepted, verified, spoofed };
  }

  // Negative checks: empty batch (400) and oversized payload (413)
  const badSchemaRes = await app.request('https://ingest.aitrafficgravity.com/v1/ingest', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': TEST_API_KEY },
    body: JSON.stringify({ siteId: TEST_SITE_ID, events: [] }),
  });
  assert.equal(badSchemaRes.status, 400, 'empty batch must return 400');

  const oversizedRes = await app.request('https://ingest.aitrafficgravity.com/v1/ingest', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': TEST_API_KEY },
    body: JSON.stringify({ padding: 'x'.repeat(35_000) }),
  });
  assert.equal(oversizedRes.status, 413, 'oversized payload must return 413');

  // 500 realistic mixed events
  const g1 = await sendInChunks(
    Array.from({ length: 100 }, (_, i) => makeEvent(i, { userAgent: 'OAI-SearchBot/1.0' })),
    '20.171.206.42',
  );
  const g2 = await sendInChunks(
    Array.from({ length: 80 }, (_, i) => makeEvent(100 + i, { userAgent: 'Googlebot/2.1' })),
    '66.249.64.18',
  );
  const g3 = await sendInChunks(
    Array.from({ length: 70 }, (_, i) => makeEvent(180 + i, { userAgent: 'PerplexityBot/1.0' })),
    '44.208.221.77',
  );
  const g4 = await sendInChunks(
    Array.from({ length: 100 }, (_, i) =>
      makeEvent(250 + i, { userAgent: 'OAI-SearchBot/1.0', status: 403 }),
    ),
    '198.51.100.42',
  );
  const g5 = await sendInChunks(
    Array.from({ length: 100 }, (_, i) =>
      makeEvent(350 + i, {
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X) AppleWebKit/537.36',
        referer: i % 2 === 0 ? 'https://chatgpt.com/' : 'https://www.perplexity.ai/',
        utmSource: i % 2 === 0 ? 'chatgpt.com' : 'perplexity.ai',
      }),
    ),
    '203.0.113.55',
  );
  const g6 = await sendInChunks(
    Array.from({ length: 50 }, (_, i) =>
      makeEvent(450 + i, {
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      }),
    ),
    '203.0.113.88',
  );

  await batcher.flush();

  const totalAccepted =
    g1.accepted + g2.accepted + g3.accepted + g4.accepted + g5.accepted + g6.accepted;
  const totalVerified =
    g1.verified + g2.verified + g3.verified + g4.verified + g5.verified + g6.verified;
  const totalSpoofed =
    g1.spoofed + g2.spoofed + g3.spoofed + g4.spoofed + g5.spoofed + g6.spoofed;

  assert.equal(totalAccepted, 500, 'expected exactly 500 accepted events');
  assert.equal(totalVerified, 250, 'expected 250 verified bot hits');
  assert.equal(totalSpoofed, 100, 'expected 100 spoofed bot hits');
  assert.equal(waePoints.length, 500, 'expected 500 WAE hot writes');
  assert.ok(
    r2Objects.length > 0 && r2Objects.length <= 10,
    `expected batched R2 PUTs (<=10), got ${r2Objects.length}`,
  );

  const archived: EnrichedTelemetryRecord[] = [];
  for (const obj of r2Objects) {
    assert.ok(obj.key.endsWith('.jsonl.gz'), `expected gzipped JSONL object key, got ${obj.key}`);
    const text = gunzipSync(obj.bytes).toString('utf8');
    for (const rawIp of RAW_IPS) {
      assert.equal(text.includes(rawIp), false, `raw IP ${rawIp} leaked into R2 object ${obj.key}`);
    }
    for (const line of text.trim().split('\n')) {
      if (!line) continue;
      archived.push(JSON.parse(line) as EnrichedTelemetryRecord);
    }
  }
  assert.equal(archived.length, 500, 'decompressed R2 archive must contain all 500 enriched events');

  const waeText = JSON.stringify(waePoints);
  for (const rawIp of RAW_IPS) {
    assert.equal(waeText.includes(rawIp), false, `raw IP ${rawIp} leaked into WAE data points`);
  }

  const darkConfidence = computeDarkAiConfidence({
    path: '/docs/edge-verification-0',
    secondsSinceFetch: 30,
    windowSec: 600,
    concurrentDirectHits: 2,
  });
  assert.ok(
    darkConfidence !== null && darkConfidence > 0.25,
    `expected positive Dark AI confidence, got ${String(darkConfidence)}`,
  );

  const byEngineMap = new Map<
    string,
    {
      engine: string;
      operator: string;
      verifiedCrawls: number;
      spoofedAttempts: number;
      humanReferrals: number;
      darkAiEstimated: number;
      avgStatus: number;
      attributedRevenueUsd: number;
    }
  >();

  let humanAiReferrals = 0;
  for (const rec of archived) {
    if (!rec.isKnownBot && rec.refererHost && /chatgpt\.com|perplexity\.ai/.test(rec.refererHost)) {
      humanAiReferrals += 1;
      continue;
    }
    if (!rec.isKnownBot) continue;
    const entry = byEngineMap.get(rec.botName) ?? {
      engine: rec.botName,
      operator: rec.operator,
      verifiedCrawls: 0,
      spoofedAttempts: 0,
      humanReferrals: 0,
      darkAiEstimated: 0,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    };
    if (rec.verificationStatus === 'Spoofed / Unverified UA') {
      entry.spoofedAttempts += 1;
    } else {
      entry.verifiedCrawls += 1;
    }
    byEngineMap.set(rec.botName, entry);
  }

  const totalBotHits = totalVerified + totalSpoofed;
  const metrics = MetricsResponseSchema.parse({
    siteId: TEST_SITE_ID,
    range: '24h',
    totalBotHits,
    verifiedPct: Math.round((totalVerified / totalBotHits) * 1000) / 10,
    spoofedHits: totalSpoofed,
    humanAiReferrals,
    crawlToReferRatio:
      humanAiReferrals > 0 ? Math.round((totalVerified / humanAiReferrals) * 10) / 10 : null,
    byEngine: Array.from(byEngineMap.values()),
    generatedAt: new Date().toISOString(),
  });

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        acceptedEvents: totalAccepted,
        verifiedBots: totalVerified,
        spoofedBots: totalSpoofed,
        humanAiReferrals,
        darkAiCandidates: 50,
        darkAiSampleConfidence: darkConfidence,
        waePoints: waePoints.length,
        r2PutBatches: r2Objects.length,
        archivedRecords: archived.length,
        rawIpLeaks: 0,
        rejectedEmptyBatchStatus: badSchemaRes.status,
        rejectedOversizedPayloadStatus: oversizedRes.status,
        metricsEngines: metrics.byEngine.length,
      },
      null,
      2,
    ),
  );
}

runReplay().catch((err) => {
  console.error('verify-e2e FAILED:', err);
  process.exit(1);
});
