import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ColdEventBatcher,
  createIngestApp,
  hashIngestKey,
  type AnalyticsEngineDataPoint,
  type ApiKeyRecord,
} from './index';

const SITE_ID = '11111111-1111-4111-8111-111111111111';
const OTHER_SITE_ID = '22222222-2222-4222-8222-222222222222';
const RAW_TEST_KEY = 'atg_live_test_key_placeholder';
const SAMPLE_IP = '135.234.64.10'; // OpenAI OAI-SearchBot sample CIDR 135.234.64.0/24
const DAILY_HASH = 'a'.repeat(64);

async function makeFixture(maxBatchSize = 100) {
  const keyHash = await hashIngestKey(RAW_TEST_KEY, 'pepper-test');
  const records = new Map<string, ApiKeyRecord>([
    [keyHash, { keyHashHex: keyHash, siteId: SITE_ID, orgId: 'org-1', active: true }],
  ]);
  const waePoints: AnalyticsEngineDataPoint[] = [];
  const r2Puts: Array<{ key: string; bytes: Uint8Array; encoding?: string }> = [];

  const batcher = new ColdEventBatcher(
    {
      async put(key, value, options) {
        r2Puts.push({
          key,
          bytes: value,
          encoding: options?.httpMetadata?.contentEncoding,
        });
      },
    },
    { maxBatchSize, maxFlushMs: 60_000 },
  );

  const app = createIngestApp({
    apiKeyStore: { lookupByHash: async (hash) => records.get(hash) ?? null },
    analytics: { writeDataPoint: (pt) => waePoints.push(pt) },
    batcher,
    dailyIpSalt: 'daily-salt-2026-12-24',
    apiKeyPepper: 'pepper-test',
  });

  return { app, waePoints, r2Puts, batcher };
}

function makeEvent(overrides: Record<string, unknown> = {}) {
  return {
    ts: '2026-12-24T12:00:00.000Z',
    path: '/pricing',
    method: 'GET',
    status: 200,
    userAgent: 'OAI-SearchBot/1.0 (+https://openai.com/searchbot)',
    ipHashDaily: DAILY_HASH,
    latencyMs: 12,
    bytes: 4096,
    samplingWeight: 1,
    ...overrides,
  };
}

test('rejects missing/invalid key (401), tenant siteId mismatch (403), and oversized payload (413)', async () => {
  const { app } = await makeFixture();

  const noKey = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    body: JSON.stringify({ events: [makeEvent()] }),
  });
  assert.equal(noKey.status, 401);

  const badKey = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: { 'x-api-key': 'wrong-key', 'content-type': 'application/json' },
    body: JSON.stringify({ events: [makeEvent()] }),
  });
  assert.equal(badKey.status, 401);

  const wrongSite = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: { 'x-api-key': RAW_TEST_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ siteId: OTHER_SITE_ID, events: [makeEvent()] }),
  });
  assert.equal(wrongSite.status, 403);

  // Oversized payload WITHOUT Content-Length header must still be rejected by stream byte cap
  const oversized = JSON.stringify({
    events: [makeEvent({ path: '/' + 'a'.repeat(35_000) })],
  });
  const tooLarge = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: { 'x-api-key': RAW_TEST_KEY, 'content-type': 'application/json' },
    body: oversized,
  });
  assert.equal(tooLarge.status, 413);
});

test('verifies bot via trusted CF-Connecting-IP, ignores spoofed headers, and never stores raw IP', async () => {
  const { app, waePoints, r2Puts, batcher } = await makeFixture(1);

  const res = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: {
      'x-api-key': RAW_TEST_KEY,
      'content-type': 'application/json',
      'cf-connecting-ip': SAMPLE_IP,
      // Attempting to spoof a non-OpenAI IP must not override trusted header
      'x-forwarded-for': '203.0.113.99',
    },
    body: JSON.stringify({ siteId: SITE_ID, events: [makeEvent()] }),
  });
  assert.equal(res.status, 202);
  const body = (await res.json()) as { accepted: number; verified: number; spoofed: number };
  assert.equal(body.accepted, 1);
  assert.equal(body.verified, 1);
  assert.equal(body.spoofed, 0);

  assert.equal(waePoints.length, 1);
  assert.deepEqual(waePoints[0]?.indexes, [SITE_ID]);
  assert.ok(!JSON.stringify(waePoints[0]).includes(SAMPLE_IP));

  await batcher.flush();
  assert.equal(r2Puts.length, 1);
  assert.equal(r2Puts[0]?.encoding, 'gzip');
  const decompressed = await new Response(
    new Blob([r2Puts[0]!.bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).text();
  assert.ok(!decompressed.includes(SAMPLE_IP), 'raw client IP must never appear in R2 JSONL');
  assert.ok(decompressed.includes('IP/CIDR Verified'));
});

test('flags spoofed user agent when trusted IP header is outside official CIDR or missing', async () => {
  const { app } = await makeFixture();
  const res = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: {
      'x-api-key': RAW_TEST_KEY,
      'content-type': 'application/json',
      // Only spoofable header provided — must NOT be trusted for CIDR verification
      'x-forwarded-for': SAMPLE_IP,
    },
    body: JSON.stringify({ events: [makeEvent()] }),
  });
  assert.equal(res.status, 202);
  const body = (await res.json()) as { accepted: number; verified: number; spoofed: number };
  assert.equal(body.verified, 0);
  assert.equal(body.spoofed, 1);
});

test('batches cold telemetry into compressed R2 JSONL instead of 1 PUT per hit', async () => {
  const { app, r2Puts, batcher } = await makeFixture(50);

  for (let i = 0; i < 12; i++) {
    const events = Array.from({ length: 10 }, (_, j) => makeEvent({ path: `/doc/${i}-${j}` }));
    const res = await app.request('http://localhost/v1/ingest', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${RAW_TEST_KEY}`,
        'content-type': 'application/json',
        'cf-connecting-ip': SAMPLE_IP,
      },
      body: JSON.stringify({ siteId: SITE_ID, events }),
    });
    assert.equal(res.status, 202);
  }

  // 120 total events with batch size 50 => exactly 2 automatic flushes + 20 buffered
  assert.equal(r2Puts.length, 2);
  assert.equal(batcher.pendingCount, 20);

  await batcher.flush();
  assert.equal(r2Puts.length, 3);
  assert.equal(batcher.pendingCount, 0);
});
