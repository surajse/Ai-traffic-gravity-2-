import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { INGEST_TIMEOUT_MS, sendNextjsTelemetry, trackNextjsRequest } from './index';

const TRUSTED_IP = '66.249.64.18';
const SPOOFED_XFF_IP = '203.0.113.77';

test('sdk-nextjs reads x-vercel-forwarded-for only, ignores X-Forwarded-For, scrubs referer, and hashes IP', async () => {
  let capturedBody = '';
  let capturedRedirect: RequestRedirect | undefined;
  let bodyCanceled = false;
  const headers = new Headers({
    'user-agent': 'Googlebot/2.1',
    'x-vercel-forwarded-for': TRUSTED_IP,
    'x-forwarded-for': SPOOFED_XFF_IP,
    referer: 'https://perplexity.ai/search?q=private&token=abc#hash',
  });

  const resObj = new Response('{}', { status: 202 });
  const origCancel = resObj.body?.cancel.bind(resObj.body);
  if (resObj.body) {
    resObj.body.cancel = async (reason?: unknown) => {
      bodyCanceled = true;
      return origCancel ? origCancel(reason) : undefined;
    };
  }

  const res = await sendNextjsTelemetry(
    {
      apiKey: 'atg_live_next_key',
      dailyIpSalt: '2026-12-26-next-salt',
      fetchImpl: async (_url, init) => {
        capturedBody = String(init?.body ?? '');
        capturedRedirect = init?.redirect;
        return resObj;
      },
    },
    { url: 'https://site.example/blog/edge?utm_source=perplexity.ai&session=leak', method: 'GET', headers },
    { status: 200, latencyMs: 8 },
  );

  assert.equal(res.sent, true);
  assert.equal(capturedRedirect, 'manual');
  assert.equal(bodyCanceled, true);
  assert.equal(capturedBody.includes(TRUSTED_IP), false);
  assert.equal(capturedBody.includes(SPOOFED_XFF_IP), false);
  assert.equal(capturedBody.includes('private'), false);
  assert.equal(capturedBody.includes('session=leak'), false);
  const parsed = JSON.parse(capturedBody) as { events: Array<{ ipHashDaily: string; path: string; referer?: string }> };
  assert.match(parsed.events[0]?.ipHashDaily ?? '', /^[a-f0-9]{64}$/);
  assert.equal(parsed.events[0]?.path, '/blog/edge');
  assert.equal(parsed.events[0]?.referer, 'https://perplexity.ai/search');
});

test('sdk-nextjs aborts within timeout, fails open, rejects unsafe endpoints/keys, and stays <150 lines', async () => {
  const headers = new Headers({ 'user-agent': 'Mozilla/5.0' });
  let aborted = false;
  const timedOut = await sendNextjsTelemetry(
    {
      apiKey: 'atg_live_next_key',
      dailyIpSalt: '2026-12-26-next-salt',
      timeoutMs: 25,
      fetchImpl: async (_url, init) =>
        await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new Error('timeout'));
          });
        }),
    },
    { url: '/home', method: 'GET', headers },
  );
  assert.equal(INGEST_TIMEOUT_MS, 500);
  assert.equal(aborted, true);
  assert.equal(timedOut.sent, false);

  let fetchCalled = false;
  const httpRes = await sendNextjsTelemetry(
    {
      apiKey: 'atg_live_next_key',
      dailyIpSalt: '2026-12-26-next-salt',
      endpoint: 'http://evil.example/ingest',
      fetchImpl: async () => {
        fetchCalled = true;
        return new Response('{}', { status: 202 });
      },
    },
    { url: '/docs', method: 'GET', headers },
  );
  assert.equal(httpRes.sent, false);
  assert.equal(fetchCalled, false);

  const nanRes = await sendNextjsTelemetry(
    {
      apiKey: 'atg_live_next_key',
      dailyIpSalt: '2026-12-26-next-salt',
      timeoutMs: Number.NaN,
      fetchImpl: async () => new Response('{}', { status: 202 }),
    },
    { url: '/docs', method: 'GET', headers },
    { status: Number.NaN, latencyMs: Number.NaN, bytes: Number.NaN, samplingWeight: Number.NaN },
  );
  assert.equal(nanRes.sent, true);

  let scheduled = false;
  trackNextjsRequest(
    {
      apiKey: 'atg_live_next_key',
      dailyIpSalt: '2026-12-26-next-salt',
      waitUntil() {
        scheduled = true;
      },
      fetchImpl: async () => new Response('{}', { status: 202 }),
    },
    { url: '/docs', method: 'GET', headers },
  );
  assert.equal(scheduled, true);

  const missingSalt = await sendNextjsTelemetry(
    { apiKey: 'atg_live_next_key', dailyIpSalt: '   ' },
    { url: '/docs', method: 'GET', headers },
  );
  assert.equal(missingSalt.sent, false);

  const lines = fs.readFileSync(path.resolve('packages/sdk-nextjs/src/index.ts'), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines < 150, `expected <150 lines, got ${lines}`);
});
