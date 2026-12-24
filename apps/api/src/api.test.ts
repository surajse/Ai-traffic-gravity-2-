import test from 'node:test';
import assert from 'node:assert/strict';
import { AuditResultSchema } from '@aitrafficgravity/shared-types';
import { createApiApp } from './index';

test('POST /v1/public/audit returns validated live AuditResult for safe public domain', async () => {
  const app = createApiApp({
    resolveAddresses: async () => ['93.184.216.34'],
    fetchImpl: async (input) => {
      const target = String(input);
      if (target.endsWith('/robots.txt')) {
        return new Response('User-agent: OAI-SearchBot\nAllow: /\n', { status: 200 });
      }
      if (target.endsWith('/license.xml')) {
        return new Response('<rsl><license rate="0.002"/></rsl>', { status: 200 });
      }
      if (target.endsWith('/llms.txt')) {
        return new Response('# Example Docs\nComplete reference index for AI retrieval.', { status: 200 });
      }
      return new Response(
        `<html><head><script type="application/ld+json">{"@type":"Organization"}</script></head><body>${'Readable SSR content. '.repeat(60)}</body></html>`,
        { status: 200 },
      );
    },
  });

  const res = await app.request('http://localhost/v1/public/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'example.com' }),
  });

  assert.equal(res.status, 200);
  const parsed = AuditResultSchema.parse(await res.json());
  assert.equal(parsed.domain, 'example.com');
  assert.equal(parsed.mode, 'live');
  assert.equal(parsed.score, 100);
  assert.equal(res.headers.get('cache-control'), 'no-store');
});

test('POST /v1/public/audit blocks URL scheme, encoded IP, and IPv6 SSRF bypass attempts', async () => {
  let fetched = false;
  const app = createApiApp({
    resolveAddresses: async () => {
      fetched = true;
      return ['93.184.216.34'];
    },
    fetchImpl: async () => {
      fetched = true;
      return new Response('should never fetch', { status: 200 });
    },
  });

  const attacks = [
    'http://example.com',
    'https://127.0.0.1/',
    'https://2130706433/',
    'https://0x7f000001/',
    'https://0177.0.0.1/',
    'https://127.1/',
    'https://169.254.169.254/latest/meta-data',
    'https://[::1]/',
    'https://[::ffff:127.0.0.1]/',
    'https://[::ffff:7f00:1]/',
    'https://localhost./',
    'https://metadata.google.internal/',
    'https://user:pass@example.com/',
    'https://example.com:8443/',
  ];

  for (const url of attacks) {
    const res = await app.request('http://localhost/v1/public/audit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    assert.equal(res.status, 400, `expected 400 for ${url}`);
  }
  assert.equal(fetched, false, 'blocked URLs must never trigger DNS or outbound fetch');
});

test('POST /v1/public/audit blocks DNS rebinding to private IPv4/IPv6 ranges', async () => {
  for (const evilIp of ['10.0.0.8', '172.16.5.4', '192.168.1.1', '169.254.169.254', '::1', '::ffff:127.0.0.1']) {
    let fetched = false;
    const app = createApiApp({
      resolveAddresses: async () => ['93.184.216.34', evilIp],
      fetchImpl: async () => {
        fetched = true;
        return new Response('nope', { status: 200 });
      },
    });
    const res = await app.request('http://localhost/v1/public/audit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'rebinding.example' }),
    });
    assert.equal(res.status, 400, `expected 400 for rebinding target ${evilIp}`);
    assert.equal(fetched, false);
  }
});

test('POST /v1/public/audit skips 302 redirects and rejects oversized request body', async () => {
  const app = createApiApp({
    resolveAddresses: async () => ['93.184.216.34'],
    fetchImpl: async () =>
      new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/' } }),
  });

  const redirectAudit = await app.request('http://localhost/v1/public/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'example.com' }),
  });
  assert.equal(redirectAudit.status, 200);
  const data = AuditResultSchema.parse(await redirectAudit.json());
  assert.equal(data.httpStatus, 302);
  assert.equal(data.ssrTextChars, 0);

  const oversized = await app.request('http://localhost/v1/public/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'https://example.com/' + 'a'.repeat(5000) }),
  });
  assert.equal(oversized.status, 413);
});

test('hostile regression: DoH partial error, redirect, or oversized response fails closed with 502', async () => {
  // Case 1: A record fails with 500 while AAAA returns public IPv6 — must NOT proceed
  const partialFailApp = createApiApp({
    fetchImpl: async (input) => {
      const target = String(input);
      if (target.includes('type=A')) return new Response('err', { status: 500 });
      if (target.includes('type=AAAA')) {
        return new Response(
          JSON.stringify({ Answer: [{ type: 28, data: '2606:2800:220:1:248:1893:25c8:1946' }] }),
          { status: 200 },
        );
      }
      return new Response('should never fetch origin', { status: 200 });
    },
  });
  const res1 = await partialFailApp.request('http://localhost/v1/public/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'example.com' }),
  });
  assert.equal(res1.status, 502);

  // Case 2: DoH redirect
  const redirectDohApp = createApiApp({
    fetchImpl: async () => new Response(null, { status: 302, headers: { location: 'https://evil.example' } }),
  });
  const res2 = await redirectDohApp.request('http://localhost/v1/public/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'example.com' }),
  });
  assert.equal(res2.status, 502);

  // Case 3: Oversized >64 KB DoH payload
  const hugeDohApp = createApiApp({
    fetchImpl: async () => new Response(' '.repeat(70 * 1024) + '{"Answer":[]}', { status: 200 }),
  });
  const res3 = await hugeDohApp.request('http://localhost/v1/public/audit', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url: 'example.com' }),
  });
  assert.equal(res3.status, 502);
});
