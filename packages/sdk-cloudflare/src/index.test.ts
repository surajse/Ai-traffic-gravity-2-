import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INGEST_TIMEOUT_MS,
  sendCloudflareTelemetry,
  trackCloudflareRequest,
} from './index';

const RAW_CF_IP = '20.171.206.42';
const SPOOFED_XFF_IP = '198.51.100.99';

test('sdk-cloudflare hashes CF-Connecting-IP, ignores X-Forwarded-For, and leaks zero raw IPs', async () => {
  let capturedBody = '';
  let capturedKey = '';
  const req = new Request('https://example.com/docs/pricing?utm_source=chatgpt.com', {
    method: 'GET',
    headers: {
      'user-agent': 'OAI-SearchBot/1.0',
      'cf-connecting-ip': RAW_CF_IP,
      'x-forwarded-for': SPOOFED_XFF_IP,
      referer: 'https://chatgpt.com/',
    },
  });

  const result = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test_key',
      dailyIpSalt: '2026-12-26-salt',
      fetchImpl: async (_url, init) => {
        capturedBody = String(init?.body ?? '');
        capturedKey = new Headers(init?.headers).get('x-api-key') ?? '';
        return new Response(JSON.stringify({ accepted: 1 }), { status: 202 });
      },
    },
    { request: req, status: 200, latencyMs: 14, bytes: 2048 },
  );

  assert.equal(result.sent, true);
  assert.equal(result.status, 202);
  assert.equal(capturedKey, 'atg_live_test_key');
  assert.equal(capturedBody.includes(RAW_CF_IP), false);
  assert.equal(capturedBody.includes(SPOOFED_XFF_IP), false);
  const parsed = JSON.parse(capturedBody) as { events: Array<{ ipHashDaily: string; utmSource?: string }> };
  assert.match(parsed.events[0]?.ipHashDaily ?? '', /^[a-f0-9]{64}$/);
  assert.equal(parsed.events[0]?.utmSource, 'chatgpt.com');
});

test('sdk-cloudflare fails open on network failure, aborts on timeout, and stays <150 lines', async () => {
  const req = new Request('https://example.com/', { method: 'GET' });

  const netErr = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test_key',
      dailyIpSalt: '2026-12-26-salt',
      fetchImpl: async () => {
        throw new Error('upstream reset');
      },
    },
    { request: req, status: 200 },
  );
  assert.equal(netErr.sent, false);

  let aborted = false;
  const timedOut = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test_key',
      dailyIpSalt: '2026-12-26-salt',
      timeoutMs: 25,
      fetchImpl: async (_url, init) =>
        await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new Error('aborted'));
          });
        }),
    },
    { request: req, status: 200 },
  );
  assert.equal(INGEST_TIMEOUT_MS, 500);
  assert.equal(aborted, true);
  assert.equal(timedOut.sent, false);

  let waited = false;
  trackCloudflareRequest(
    {
      waitUntil(promise) {
        waited = true;
        void promise;
      },
    },
    { apiKey: '', dailyIpSalt: '' },
    { request: req, status: 200 },
  );
  assert.equal(waited, true);

  const lines = fs.readFileSync(path.resolve('packages/sdk-cloudflare/src/index.ts'), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines < 150, `expected <150 lines, got ${lines}`);
});
