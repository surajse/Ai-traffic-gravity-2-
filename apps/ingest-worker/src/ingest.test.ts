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

test('hostile regression: rejects loose key store mismatch via timingSafeEqualHex', async () => {
  const batcher = new ColdEventBatcher({ async put() {} }, { maxBatchSize: 100 });
  const app = createIngestApp({
    // Simulates a buggy/collation-insensitive store returning a record for a DIFFERENT hash
    apiKeyStore: {
      lookupByHash: async () => ({
        keyHashHex: '0'.repeat(64),
        siteId: SITE_ID,
        orgId: 'org-1',
        active: true,
      }),
    },
    analytics: { writeDataPoint() {} },
    batcher,
    dailyIpSalt: 'daily-salt-2026-12-24',
  });

  const res = await app.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: { 'x-api-key': RAW_TEST_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ events: [makeEvent()] }),
  });
  assert.equal(res.status, 401);
});

test('hostile regression: empty dailyIpSalt fails closed (500) and missing trusted IP re-hashes caller ipHashDaily', async () => {
  const keyHash = await hashIngestKey(RAW_TEST_KEY, '');
  const r2Puts: Uint8Array[] = [];

  const noSaltApp = createIngestApp({
    apiKeyStore: {
      lookupByHash: async () => ({ keyHashHex: keyHash, siteId: SITE_ID, orgId: 'org-1', active: true }),
    },
    analytics: { writeDataPoint() {} },
    batcher: new ColdEventBatcher({ async put() {} }, { maxBatchSize: 100 }),
    dailyIpSalt: '   ',
  });
  const noSaltRes = await noSaltApp.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: { 'x-api-key': RAW_TEST_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ events: [makeEvent()] }),
  });
  assert.equal(noSaltRes.status, 500);

  const saltedBatcher = new ColdEventBatcher(
    { async put(_key, bytes) { r2Puts.push(bytes); } },
    { maxBatchSize: 100 },
  );
  const saltedApp = createIngestApp({
    apiKeyStore: {
      lookupByHash: async () => ({ keyHashHex: keyHash, siteId: SITE_ID, orgId: 'org-1', active: true }),
    },
    analytics: { writeDataPoint() {} },
    batcher: saltedBatcher,
    dailyIpSalt: 'salt-day-1',
  });
  const okRes = await saltedApp.request('http://localhost/v1/ingest', {
    method: 'POST',
    headers: { 'x-api-key': RAW_TEST_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ events: [makeEvent({ ipHashDaily: DAILY_HASH })] }),
  });
  assert.equal(okRes.status, 202);
  await saltedBatcher.flush();
  const decompressed = await new Response(
    new Blob([r2Puts[0]!]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).text();
  assert.ok(!decompressed.includes(DAILY_HASH), 'caller-supplied ipHashDaily must be re-salted server-side');
});

test('hostile regression: ColdEventBatcher retains failed batch for retry on R2 put error', async () => {
  let attempts = 0;
  const saved: Uint8Array[] = [];
  const batcher = new ColdEventBatcher(
    {
      async put(_key, bytes) {
        attempts += 1;
        if (attempts === 1) throw new Error('transient R2 503');
        saved.push(bytes);
      },
    },
    { maxBatchSize: 10, maxBufferCap: 50 },
  );

  batcher.enqueue([
    {
      siteId: SITE_ID,
      orgId: 'org-1',
      ts: '2026-12-24T12:00:00.000Z',
      path: '/a',
      method: 'GET',
      status: 200,
      ipHashDaily: DAILY_HASH,
      isKnownBot: false,
      operator: 'Unknown',
      botName: 'Human',
      intent: null,
      asnOrg: null,
      verificationStatus: 'Not a Bot',
      matchedCidr: null,
      utmSource: null,
      refererHost: null,
      latencyMs: 5,
      bytes: 100,
      samplingWeight: 1,
    },
  ]);

  await assert.rejects(() => batcher.flush(), /transient R2 503/);
  assert.equal(batcher.pendingCount, 1, 'failed batch must remain buffered for retry');

  const flushed = await batcher.flush();
  assert.equal(flushed, 1);
  assert.equal(saved.length, 1);
  assert.equal(batcher.pendingCount, 0);
});
