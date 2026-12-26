import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { INGEST_TIMEOUT_MS, sendNodeTelemetry, trackNodeRequest } from './index';

const SOCKET_IP = '44.208.221.77';
const SPOOFED_XFF_IP = '198.51.100.25';

test('sdk-node uses socket.remoteAddress fallback, ignores X-Forwarded-For, and leaks zero raw IPs', async () => {
  let capturedBody = '';
  const res = await sendNodeTelemetry(
    {
      apiKey: 'atg_live_node_key',
      dailyIpSalt: '2026-12-26-node-salt',
      fetchImpl: async (_url, init) => {
        capturedBody = String(init?.body ?? '');
        return new Response('{}', { status: 202 });
      },
    },
    {
      url: '/api/docs?utm_source=chatgpt.com',
      method: 'GET',
      headers: {
        'user-agent': 'PerplexityBot/1.0',
        'x-forwarded-for': SPOOFED_XFF_IP,
      },
      socket: { remoteAddress: SOCKET_IP },
    },
    { status: 200, latencyMs: 11, bytes: 1024 },
  );

  assert.equal(res.sent, true);
  assert.equal(capturedBody.includes(SOCKET_IP), false);
  assert.equal(capturedBody.includes(SPOOFED_XFF_IP), false);
  const parsed = JSON.parse(capturedBody) as { events: Array<{ ipHashDaily: string }> };
  assert.match(parsed.events[0]?.ipHashDaily ?? '', /^[a-f0-9]{64}$/);
});

test('sdk-node fails open, aborts on timeout, and stays <150 lines', async () => {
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

  const errRes = await sendNodeTelemetry(
    {
      apiKey: 'atg_live_node_key',
      dailyIpSalt: '2026-12-26-node-salt',
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
    },
    { url: '/', method: 'GET', headers: {} },
  );
  assert.equal(errRes.sent, false);

  assert.doesNotThrow(() =>
    trackNodeRequest(
      { apiKey: 'atg_live_node_key', dailyIpSalt: '2026-12-26-node-salt', fetchImpl: async () => new Response('{}', { status: 202 }) },
      { url: '/', method: 'GET', headers: {} },
    ),
  );

  const lines = fs.readFileSync(path.resolve('packages/sdk-node/src/index.ts'), 'utf8').trimEnd().split('\n').length;
  assert.ok(lines < 150, `expected <150 lines, got ${lines}`);
});
