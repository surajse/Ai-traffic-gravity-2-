import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyBotRequest,
  computeDarkAiConfidence,
  getTrustedClientIp,
  matchesCidrIpv4,
  parseIpv4ToInt,
} from './verifier';

test('CIDR matching handles boundaries accurately and rejects invalid IPv4', () => {
  assert.equal(matchesCidrIpv4('135.234.64.1', '135.234.64.0/24'), true);
  assert.equal(matchesCidrIpv4('135.234.64.255', '135.234.64.0/24'), true);
  assert.equal(matchesCidrIpv4('135.234.65.1', '135.234.64.0/24'), false);
  assert.equal(matchesCidrIpv4('66.249.95.254', '66.249.64.0/19'), true);
  assert.equal(matchesCidrIpv4('66.249.96.1', '66.249.64.0/19'), false);
  assert.equal(parseIpv4ToInt('999.0.0.1'), null);
  assert.equal(parseIpv4ToInt('01.2.3.4'), null);
});

test('getTrustedClientIp reads platform-trusted headers only', () => {
  const headers = new Headers({ 'cf-connecting-ip': '135.234.64.9' });
  assert.equal(getTrustedClientIp(headers), '135.234.64.9');

  const vercelHeaders = { 'x-vercel-forwarded-for': '44.208.221.4, 1.2.3.4' };
  assert.equal(getTrustedClientIp(vercelHeaders), '44.208.221.4');

  assert.equal(getTrustedClientIp({}), null);
});

test('classifyBotRequest distinguishes verified bots, Web Bot Auth, spoofers, and humans', () => {
  const verifiedSig = classifyBotRequest({
    userAgent: 'OAI-SearchBot/1.0',
    ip: null,
    signatureAgentVerified: true,
  });
  assert.equal(verifiedSig.verificationStatus, 'Signature-Agent Verified');
  assert.equal(verifiedSig.intent, 'Retrieval');

  const verifiedCidr = classifyBotRequest({
    userAgent: 'PerplexityBot/1.0',
    ip: '44.208.221.12',
  });
  assert.equal(verifiedCidr.verificationStatus, 'IP/CIDR Verified');
  assert.equal(verifiedCidr.operator, 'Perplexity');

  const spoofed = classifyBotRequest({
    userAgent: 'GPTBot/1.2',
    ip: '203.0.113.55',
  });
  assert.equal(spoofed.verificationStatus, 'Spoofed / Unverified UA');
  assert.equal(spoofed.asnOrg, null);

  const human = classifyBotRequest({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
    ip: '93.184.216.34',
  });
  assert.equal(human.verificationStatus, 'Not a Bot');
});

test('computeDarkAiConfidence weights path specificity and suppresses noisy root collisions', () => {
  const deep = computeDarkAiConfidence({
    path: '/docs/stripe-webhooks',
    secondsSinceFetch: 45,
    windowSec: 600,
    concurrentDirectHits: 1,
  });
  assert.ok(deep !== null && deep >= 0.7 && deep <= 0.92);

  const noisyRoot = computeDarkAiConfidence({
    path: '/',
    secondsSinceFetch: 30,
    windowSec: 600,
    concurrentDirectHits: 18,
  });
  assert.equal(noisyRoot, null);

  const expired = computeDarkAiConfidence({
    path: '/pricing',
    secondsSinceFetch: 900,
    windowSec: 600,
    concurrentDirectHits: 1,
  });
  assert.equal(expired, null);
});
