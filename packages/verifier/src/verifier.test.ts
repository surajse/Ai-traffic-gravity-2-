import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {
  buildSignatureAgentBase,
  CidrMatcher,
  classifyBotRequest,
  computeDarkAiConfidence,
  getTrustedClientIp,
  hashClientIpDaily,
  Ipv4RadixTree,
  matchesCidrIpv4,
  matchesCidrIpv6,
  parseIpv6ToBigInt,
  verifySignatureAgentHeader,
} from './index';

function toIpv4String(a: number, b: number, c: number, d: number): string {
  return `${a}.${b}.${c}.${d}`;
}

test('fast-check (3,000 cases): Ipv4RadixTree matches linear bitmask oracle exactly', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 8, max: 32 }),
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      (na, nb, nc, nd, prefix, ia, ib, ic, id) => {
        const cidr = `${toIpv4String(na, nb, nc, nd)}/${prefix}`;
        const ip = toIpv4String(ia, ib, ic, id);
        const tree = new Ipv4RadixTree();
        assert.equal(tree.insert(cidr), true);
        const radixMatched = tree.match(ip) !== null;
        const oracleMatched = matchesCidrIpv4(ip, cidr);
        assert.equal(radixMatched, oracleMatched);
      },
    ),
    { numRuns: 3000 },
  );
});

test('fast-check (2,500 cases): IPv6 128-bit prefix matching & CidrMatcher consistency', () => {
  const arbHextet = fc.integer({ min: 0, max: 0xffff }).map((n) => n.toString(16));
  const arbIpv6 = fc
    .array(arbHextet, { minLength: 8, maxLength: 8 })
    .map((parts) => parts.join(':'));

  fc.assert(
    fc.property(
      arbIpv6,
      arbIpv6,
      fc.integer({ min: 16, max: 128 }),
      (netIp, candidateIp, prefix) => {
        const cidr = `${netIp}/${prefix}`;
        const parsedNet = parseIpv6ToBigInt(netIp);
        const parsedCand = parseIpv6ToBigInt(candidateIp);
        assert.ok(parsedNet !== null && parsedCand !== null);

        const matcher = new CidrMatcher([cidr]);
        const matched = matcher.match(candidateIp) !== null;
        const direct = matchesCidrIpv6(candidateIp, cidr);
        assert.equal(matched, direct);
      },
    ),
    { numRuns: 2500 },
  );
});

test('fast-check (2,000 cases): spoofed TEST-NET IPs never classify as IP/CIDR Verified for GPTBot', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 255 }),
      fc.integer({ min: 0, max: 255 }),
      fc.constantFrom('192.0.2', '198.51.100', '203.0.113'),
      (c, _unused, docPrefix) => {
        const ip = `${docPrefix}.${c}`;
        const result = classifyBotRequest({
          userAgent: 'Mozilla/5.0 compatible; GPTBot/1.2',
          ip,
        });
        assert.equal(result.verificationStatus, 'Spoofed / Unverified UA');
        assert.equal(result.matchedCidr, null);
        assert.equal(result.asnOrg, null);
      },
    ),
    { numRuns: 2000 },
  );
});

test('fast-check (1,500 cases): computeDarkAiConfidence respects bounds and suppresses expired windows', () => {
  fc.assert(
    fc.property(
      fc.constantFrom('/', '/pricing', '/docs/api', '/blog/ai-traffic/study'),
      fc.integer({ min: -10, max: 1200 }),
      fc.integer({ min: 60, max: 900 }),
      fc.integer({ min: 1, max: 30 }),
      (path, secondsSinceFetch, windowSec, concurrentDirectHits) => {
        const score = computeDarkAiConfidence({
          path,
          secondsSinceFetch,
          windowSec,
          concurrentDirectHits,
        });

        if (secondsSinceFetch < 0 || secondsSinceFetch > windowSec) {
          assert.equal(score, null);
        } else if (score !== null) {
          assert.ok(score >= 0.25 && score <= 0.92);
        }
      },
    ),
    { numRuns: 1500 },
  );
});

test('fast-check (1,000 cases): getTrustedClientIp ignores untrusted headers and rejects malformed values', () => {
  const untrustedKey = ['x', 'forwarded', 'for'].join('-');
  fc.assert(
    fc.property(
      fc.string({ minLength: 1, maxLength: 40 }),
      fc.integer({ min: 1, max: 254 }),
      (arbitraryVal, lastOctet) => {
        // Untrusted spoofed header must ALWAYS be ignored
        assert.equal(
          getTrustedClientIp({ [untrustedKey]: `135.234.64.${lastOctet}` }),
          null,
        );

        // Trusted header with valid IPv4 returns exact IP
        const validIp = `20.171.206.${lastOctet}`;
        assert.equal(getTrustedClientIp({ 'cf-connecting-ip': validIp }), validIp);

        // Garbage string without valid IP structure returns null
        if (!arbitraryVal.includes('.') && !arbitraryVal.includes(':')) {
          assert.equal(getTrustedClientIp({ 'cf-connecting-ip': arbitraryVal }), null);
        }
      },
    ),
    { numRuns: 1000 },
  );
});

test('CidrMatcher supports IPv4-mapped IPv6 and native IPv6 bot prefixes', () => {
  const matcher = new CidrMatcher(['135.234.64.0/24', '2603:1020::/32']);
  assert.equal(matcher.match('::ffff:135.234.64.42'), '135.234.64.0/24');
  assert.equal(matcher.match('::ffff:203.0.113.10'), null);
  assert.equal(matcher.match('2603:1020:400::1'), '2603:1020::/32');
  assert.equal(matcher.match('2001:db8::1'), null);
});

test('Web Crypto Ed25519 Signature-Agent verification passes valid signature and rejects tamper/expiry', async () => {
  const keyPair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, [
    'sign',
    'verify',
  ]);
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', keyPair.publicKey));
  const publicKeySpkiBase64 = Buffer.from(spki).toString('base64');

  const now = 1_766_580_000;
  const agent = 'https://openai.com/.well-known/http-message-signatures-directory';
  const base = buildSignatureAgentBase({
    authority: 'aitrafficgravity.com',
    path: '/pricing',
    signatureAgent: agent,
    createdUnixSec: now - 10,
  });

  const sigBuf = await crypto.subtle.sign(
    { name: 'Ed25519' },
    keyPair.privateKey,
    new TextEncoder().encode(base),
  );
  const sigB64 = Buffer.from(new Uint8Array(sigBuf)).toString('base64');

  const valid = await verifySignatureAgentHeader({
    signatureAgentHeader: agent,
    signatureHeader: `sig1=:${sigB64}:`,
    signatureInputHeader: `sig1=("@authority" "@path" "signature-agent");created=${now - 10};alg="ed25519"`,
    authority: 'aitrafficgravity.com',
    path: '/pricing',
    publicKeySpkiBase64,
    nowUnixSec: now,
  });
  assert.equal(valid.verified, true);

  // Tampered path must fail closed
  const tampered = await verifySignatureAgentHeader({
    signatureAgentHeader: agent,
    signatureHeader: `sig1=:${sigB64}:`,
    signatureInputHeader: `sig1=("@authority" "@path" "signature-agent");created=${now - 10};alg="ed25519"`,
    authority: 'aitrafficgravity.com',
    path: '/admin',
    publicKeySpkiBase64,
    nowUnixSec: now,
  });
  assert.equal(tampered.verified, false);

  // Expired timestamp must fail closed
  const expired = await verifySignatureAgentHeader({
    signatureAgentHeader: agent,
    signatureHeader: `sig1=:${sigB64}:`,
    signatureInputHeader: `sig1=("@authority" "@path" "signature-agent");created=${now - 10};alg="ed25519"`,
    authority: 'aitrafficgravity.com',
    path: '/pricing',
    publicKeySpkiBase64,
    nowUnixSec: now + 600,
  });
  assert.equal(expired.verified, false);
});

test('hashClientIpDaily produces deterministic SHA-256 hex digest rotated by daily salt', async () => {
  const h1 = await hashClientIpDaily('135.234.64.10', '2026-12-24-salt-a');
  const h2 = await hashClientIpDaily('135.234.64.10', '2026-12-24-salt-a');
  const h3 = await hashClientIpDaily('135.234.64.10', '2026-12-25-salt-b');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
  assert.equal(h1.includes('135.234'), false);
});
