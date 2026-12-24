import test from 'node:test';
import assert from 'node:assert/strict';
import { isBlockedIpAddress, validatePublicAuditUrl } from './ssrf';

test('accepts bare public hostname and normalizes to https', () => {
  const result = validatePublicAuditUrl('example.com');
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.domain, 'example.com');
    assert.equal(result.url.href, 'https://example.com/');
  }
});

test('blocks loopback, RFC1918, link-local metadata, and IPv4-mapped IPv6 addresses', () => {
  assert.equal(isBlockedIpAddress('127.0.0.1'), true);
  assert.equal(isBlockedIpAddress('10.2.3.4'), true);
  assert.equal(isBlockedIpAddress('172.16.0.5'), true);
  assert.equal(isBlockedIpAddress('192.168.1.10'), true);
  assert.equal(isBlockedIpAddress('169.254.169.254'), true);
  assert.equal(isBlockedIpAddress('::1'), true);
  assert.equal(isBlockedIpAddress('::ffff:127.0.0.1'), true);
  assert.equal(isBlockedIpAddress('fe80::1'), true);
  assert.equal(isBlockedIpAddress('93.184.216.34'), false);
});

test('rejects http scheme, localhost, credentials, custom ports, and metadata hosts', () => {
  assert.equal(validatePublicAuditUrl('http://example.com').ok, false);
  assert.equal(validatePublicAuditUrl('https://localhost').ok, false);
  assert.equal(validatePublicAuditUrl('https://metadata.google.internal').ok, false);
  assert.equal(validatePublicAuditUrl('https://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validatePublicAuditUrl('https://user:pass@example.com').ok, false);
  assert.equal(validatePublicAuditUrl('https://example.com:8443').ok, false);
  assert.equal(validatePublicAuditUrl('javascript:alert(1)').ok, false);
  assert.equal(validatePublicAuditUrl('').ok, false);
});
