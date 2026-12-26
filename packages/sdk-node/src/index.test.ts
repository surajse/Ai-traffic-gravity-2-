import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { hashClientIpDaily } from '@aitrafficgravity/verifier';
import { INGEST_TIMEOUT_MS, sendNodeTelemetry, trackNodeRequest } from './index';

const SOCKET_IP = '44.208.221.77';
const SPOOFED_XFF_IP = '198.51.100.25';

test('sdk-node uses socket.remoteAddress fallback, ignores X-Forwarded-For, scrubs referer, and leaks zero raw IPs', async () => {
  let capturedBody = '';
  let capturedRedirect: RequestRedirect | undefined;
  let bodyCanceled = false;
  const resObj = new Response('{}', { status: 202 });
  const origCancel = resObj.body?.cancel.bind(resObj.body);
  if (resObj.body) {
    resObj.body.cancel = async (reason?: unknown) => {
      bodyCanceled = true;
      return origCancel ? origCancel(reason) : undefined;
    };
  }

  const res = await sendNodeTelemetry(
    {
      apiKey: 'atg_live_node_key',
      dailyIpSalt: '2026-12-26-node-salt',
      fetchImpl: async (_url, init) => {
        capturedBody = String(init?.body ?? '');
        capturedRedirect = init?.redirect;
        return resObj;
      },
    },
    {
      url: '/api/docs?utm_source=chatgpt.com&api_key=leak',
      method: 'GET',
      headers: {
        'user-agent': 'PerplexityBot/1.0',
        'x-forwarded-for': SPOOFED_XFF_IP,
        referer: 'https://claude.ai/chat/123?token=secret#frag',
      },
      socket: { remoteAddress: SOCKET_IP },
    },
    { status: 200, latencyMs: 11, bytes: 1024 },
  );

  assert.equal(res.sent, true);
  assert.equal(capturedRedirect, 'manual');
  assert.equal(bodyCanceled, true);
  assert.equal(capturedBody.includes(SOCKET_IP), false);
  assert.equal(capturedBody.includes(SPOOFED_XFF_IP), false);
  assert.equal(capturedBody.includes('token=secret'), false);
  assert.equal(capturedBody.includes('api_key=leak'), false);
  const parsed = JSON.parse(capturedBody) as { events: Array<{ ipHashDaily: string; referer?: string }> };
  assert.match(parsed.events[0]?.ipHashDaily ?? '', /^[a-f0-9]{64}$/);
  assert.equal(parsed.events[0]?.referer, 'https://claude.ai/chat/123');
});

test('sdk-node fails open, rejects blank socket as empty IP, rejects unsafe endpoints, and stays <150 lines', async () => {
  let aborted = false;
  const timedOut = await sendNodeTelemetry(
    {
      apiKey: 'atg_live_node_key',
      dailyIpSalt: '2026-12-26-node-salt',
      timeoutMs: 25,
      fetchImpl: async (_url, init) =>
        await new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            aborted = true;
            reject(new Error('timeout'));
          });
        }),
    },
    { url: '/', method: 'GET', headers: {} },
  );
  assert.equal(INGEST_TIMEOUT_MS, 500);
  assert.equal(aborted, true);
  assert.equal(timedOut.sent, false);

  const fallbackHash = await hashClientIpDaily('untrusted-socket', '2026-12-26-node-salt');
  let capturedHash = '';
  const blankSocketRes = await sendNodeTelemetry(
    {
      apiKey: 'atg_live_node_key',
      dailyIpSalt: '2026-12-26-node-salt',
      fetchImpl: async (_url, init) => {
        const parsed = JSON.parse(String(init?.body ?? '{}')) as { events: Array<{ ipHashDaily: string }> };
        capturedHash = parsed.events[0]?.ipHashDaily ?? '';
        return new Response('{}', { status: 202 });
      },
    },
    { url: '/', method: 'GET', headers: {}, socket: { remoteAddress: '   ' } },
  );
  assert.equal(blankSocketRes.sent, true);
  assert.equal(capturedHash, fallbackHash);

  let fetchCalled = false;
  const httpRes = await sendNodeTelemetry(
    {
      apiKey: 'atg_live_node_key',
      dailyIpSalt: '2026-12-26-node-salt',
      endpoint: 'http://evil.example/ingest',
      fetchImpl: async () => {
        fetchCalled = true;
        return new Response('{}', { status: 202 });
      },
    },
    { url: '/', method: 'GET', headers: {} },
  );
  assert.equal(httpRes.sent, false);
  assert.equal(fetchCalled, false);

  assert.doesNotThrow(() =>
    trackNodeRequest(
      { apiKey: 'atg_live_node_key', dailyIpSalt: '2026-12-26-node-salt', fetchImpl: async () => new Response('{}', { status: 202 }) },
      { url: '/', method: 'GET', headers: {} },
    ),
  );

  const lines = fs.readFileSync(path.resolve('packages/sdk-node/src/index.ts'), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines < 150, `expected <150 lines, got ${lines}`);
});
