import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isBlockedIpAddress,
  safeFetchPublicText,
  validatePublicAuditUrl,
} from './ssrf';

test('accepts bare public hostname and normalizes to https', () => {
  const result = validatePublicAuditUrl('example.com');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.domain, 'example.com');
    assert.equal(result.url.href, 'https://example.com/');
  }
});

test('blocks loopback, RFC1918, link-local metadata, NAT64, 6to4, and IPv4-mapped IPv6 addresses', () => {
  const blocked = [
    '0.0.0.0',
    '127.0.0.1',
    '127.255.255.254',
    '10.2.3.4',
    '100.64.0.1',
    '172.16.0.5',
    '192.168.1.10',
    '169.254.169.254',
    '192.88.99.1',
    '198.18.0.1',
    '224.0.0.1',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:169.254.169.254',
    '::ffff:a9fe:a9fe',
    '64:ff9b::127.0.0.1',
    '2002:7f00:0001::',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '2130706433',
    '0x7f000001',
    '0177.0.0.1',
    '127.1',
    '',
  ];
  for (const addr of blocked) {
    assert.equal(isBlockedIpAddress(addr), true, `expected blocked IP: ${addr}`);
  }
  assert.equal(isBlockedIpAddress('93.184.216.34'), false);
  assert.equal(isBlockedIpAddress('2606:2800:220:1:248:1893:25c8:1946'), false);
});

test('rejects http scheme, localhost, credentials, custom ports, trailing dots, and IP encodings', () => {
  const rejected = [
    '',
    'http://example.com',
    'https://localhost',
    'https://localhost.',
    'https://app.localhost',
    'https://metadata.google.internal',
    'https://metadata.google.internal.',
    'https://169.254.169.254/latest/meta-data',
    'https://2130706433/',
    'https://0x7f000001/',
    'https://0177.0.0.1/',
    'https://127.1/',
    'https://[::1]/',
    'https://[::ffff:127.0.0.1]/',
    'https://[::ffff:7f00:1]/',
    'https://user:pass@example.com',
    'https://example.com:8443',
    'https://example.com./',
    'https://example.com\\@127.0.0.1',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'gopher://127.0.0.1:6379',
  ];
  for (const input of rejected) {
    assert.equal(validatePublicAuditUrl(input).ok, false, `expected rejected URL: ${input}`);
  }
});

test('safeFetchPublicText rejects redirects and truncates payloads over maxBytes', async () => {
  const redirectRes = await safeFetchPublicText('https://example.com/', {
    fetchImpl: async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1' } }),
  });
  assert.equal(redirectRes.ok, false);
  if (!redirectRes.ok) {
    assert.equal(redirectRes.status, 302);
  }

  const bigBody = new Uint8Array(640 * 1024).fill(65); // 'A' * 640 KB
  const largeRes = await safeFetchPublicText('https://example.com/', {
    maxBytes: 512 * 1024,
    fetchImpl: async () => new Response(bigBody, { status: 200 }),
  });
  assert.equal(largeRes.ok, true);
  if (largeRes.ok) {
    assert.equal(largeRes.truncated, true);
    assert.equal(largeRes.text.length, 512 * 1024);
  }
});

test('hostile regression: blocks percent-encoded hosts, unclosed brackets, Teredo, site-local, and preserves validated origin', async () => {
  assert.equal(validatePublicAuditUrl('https://127%2e0%2e0%2e1/').ok, false);
  assert.equal(validatePublicAuditUrl('https://local%68ost/').ok, false);
  assert.equal(validatePublicAuditUrl('https://[127.0.0.1/').ok, false);
  assert.equal(isBlockedIpAddress('2001:0000:4136:e378:8000:63bf:3fff:fdd2'), true);
  assert.equal(isBlockedIpAddress('fec0::1'), true);

  let seenUrl = '';
  const res = await safeFetchPublicText('https://EXAMPLE.COM:443/robots.txt?v=1', {
    fetchImpl: async (input) => {
      seenUrl = String(input);
      return new Response('ok', { status: 200 });
    },
  });
  assert.equal(res.ok, true);
  assert.equal(seenUrl, 'https://example.com/robots.txt?v=1');
});
