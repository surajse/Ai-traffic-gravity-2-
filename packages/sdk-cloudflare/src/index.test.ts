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
  let capturedRedirect: RequestRedirect | undefined;
  let bodyCanceled = false;
  const req = new Request('https://example.com/docs/pricing?utm_source=chatgpt.com&token=supersecret', {
    method: 'GET',
    headers: {
      'user-agent': 'OAI-SearchBot/1.0',
      'cf-connecting-ip': RAW_CF_IP,
      'x-forwarded-for': SPOOFED_XFF_IP,
      referer: 'https://chatgpt.com/c/abc123?secret_token=leakme#frag',
    },
  });

  const resObj = new Response(JSON.stringify({ accepted: 1 }), { status: 202 });
  const origCancel = resObj.body?.cancel.bind(resObj.body);
  if (resObj.body) {
    resObj.body.cancel = async (reason?: unknown) => {
      bodyCanceled = true;
      return origCancel ? origCancel(reason) : undefined;
    };
  }

  const result = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test_key',
      dailyIpSalt: '2026-12-26-salt',
      fetchImpl: async (_url, init) => {
        capturedBody = String(init?.body ?? '');
        capturedKey = new Headers(init?.headers).get('x-api-key') ?? '';
        capturedRedirect = init?.redirect;
        return resObj;
      },
    },
    { request: req, status: 200, latencyMs: 14, bytes: 2048 },
  );

  assert.equal(result.sent, true);
  assert.equal(result.status, 202);
  assert.equal(capturedKey, 'atg_live_test_key');
  assert.equal(capturedRedirect, 'manual');
  assert.equal(bodyCanceled, true);
  assert.equal(capturedBody.includes(RAW_CF_IP), false);
  assert.equal(capturedBody.includes(SPOOFED_XFF_IP), false);
  assert.equal(capturedBody.includes('secret_token'), false);
  assert.equal(capturedBody.includes('supersecret'), false);
  assert.equal(capturedBody.includes('#frag'), false);
  const parsed = JSON.parse(capturedBody) as {
    events: Array<{ ipHashDaily: string; utmSource?: string; referer?: string }>;
  };
  assert.match(parsed.events[0]?.ipHashDaily ?? '', /^[a-f0-9]{64}$/);
  assert.equal(parsed.events[0]?.utmSource, 'chatgpt.com');
  assert.equal(parsed.events[0]?.referer, 'https://chatgpt.com/c/abc123');
});

test('sdk-cloudflare fails open on network failure, aborts on timeout, rejects unsafe configs, and stays <150 lines', async () => {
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

  let fetchCalled = false;
  const httpRes = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test_key',
      dailyIpSalt: '2026-12-26-salt',
      endpoint: 'http://evil.example/ingest',
      fetchImpl: async () => {
        fetchCalled = true;
        return new Response('{}', { status: 202 });
      },
    },
    { request: req, status: 200 },
  );
  assert.equal(httpRes.sent, false);
  assert.equal(fetchCalled, false);

  const crlfKey = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test\r\nX-Injected: 1',
      dailyIpSalt: '2026-12-26-salt',
      fetchImpl: async () => {
        fetchCalled = true;
        return new Response('{}', { status: 202 });
      },
    },
    { request: req, status: 200 },
  );
  assert.equal(crlfKey.sent, false);
  assert.equal(fetchCalled, false);

  const nanInput = await sendCloudflareTelemetry(
    {
      apiKey: 'atg_live_test_key',
      dailyIpSalt: '2026-12-26-salt',
      timeoutMs: Number.NaN,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          events: Array<{ status: number; latencyMs: number; bytes: number; samplingWeight: number }>;
        };
        assert.equal(body.events[0]?.status, 200);
        assert.equal(body.events[0]?.latencyMs, 0);
        assert.equal(body.events[0]?.bytes, 0);
        assert.equal(body.events[0]?.samplingWeight, 1);
        return new Response('{}', { status: 202 });
      },
    },
    { request: req, status: Number.NaN, latencyMs: Number.NaN, bytes: Number.NaN, samplingWeight: Number.NaN },
  );
  assert.equal(nanInput.sent, true);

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
