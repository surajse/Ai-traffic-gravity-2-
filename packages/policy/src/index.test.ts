import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_POLICY_ACTIONS, type BotRegistryEntry } from '@aitrafficgravity/bot-registry';
import {
  POLICY_EXPORT_META,
  generateCloudflareWaf,
  generateNginxConfig,
  generateRobotsTxt,
  generateRslLicenseXml,
  sanitizePolicyDomain,
} from './index';

test('policy package sanitizes untrusted domain input across exports', () => {
  assert.equal(sanitizePolicyDomain('https://Acme.com/path?x=1\nDisallow: /'), 'acme.com');
  assert.equal(sanitizePolicyDomain('"><script>alert(1)</script>'), 'scriptalert1');
  assert.equal(sanitizePolicyDomain('   '), 'example.com');

  const dirtyConfig = {
    domain: 'https://evil.example/\nUser-agent: *\nDisallow: /"<tag>',
    rslRatePer1kUsd: 999,
    blockSpoofers: true,
    serveMarkdownToRetrieval: false,
    actions: { ...DEFAULT_POLICY_ACTIONS, gptbot: 'block' as const, claudebot: 'rsl-paid' as const },
  };

  const robots = generateRobotsTxt(dirtyConfig);
  assert.ok(!robots.includes('<tag>'));
  assert.match(robots, /# Domain: evil\.example/);
  assert.match(robots, /\$100\.00 \/ 1K fetches/);

  const waf = generateCloudflareWaf(dirtyConfig);
  assert.ok(!waf.includes('<tag>'));
  assert.match(waf, /# Domain: evil\.example/);

  const nginx = generateNginxConfig(dirtyConfig);
  assert.ok(!nginx.includes(';Disallow'));
  assert.match(nginx, /server_name evil\.example;/);

  const xml = generateRslLicenseXml(dirtyConfig);
  assert.ok(!xml.includes('<tag>'));
  assert.match(xml, /amount-per-1k="100\.00"/);
  assert.equal(POLICY_EXPORT_META.rsl.filename, 'license.xml');
});

test('hostile regression: policy exports neutralize regex/brace/comment/control injection in bot tokens', () => {
  const hostileBot: BotRegistryEntry = {
    id: 'hostile-bot',
    token: 'EvilBot#comment{(a+)+}$\\";\r\nDisallow: /',
    operator: 'Evil',
    intent: 'Training',
    asnOrg: 'AS0',
    officialFeedUrl: 'https://example.com/feed.json',
    signatureAgentSupported: false,
    defaultPolicy: 'block',
    sampleCidrs: [],
    description: 'Hostile token test fixture',
  };
  const cfg = {
    domain: 'example.com',
    rslRatePer1kUsd: Number.NaN,
    blockSpoofers: false,
    serveMarkdownToRetrieval: false,
    actions: { 'hostile-bot': 'block' as const },
  };

  const robots = generateRobotsTxt(cfg, [hostileBot]);
  assert.ok(!robots.includes('#comment'), 'robots.txt must strip # comments from tokens');
  assert.ok(!robots.includes('Disallow: /\nDisallow: /'), 'robots.txt must not duplicate injected directives');
  assert.ok(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\r]/.test(robots));

  const nginx = generateNginxConfig(cfg, [hostileBot]);
  const mapLine = nginx.split('\n').find((l) => l.includes('~*')) ?? '';
  assert.ok(mapLine.includes('~*EvilBot "block";'), `unexpected mapLine: ${mapLine}`);
  assert.ok(!mapLine.includes('{'), 'nginx map rule must not emit raw braces from token');
  assert.ok(!mapLine.includes('(a+)+'), 'nginx map rule must not emit ReDoS quantifiers from token');
  assert.ok(!mapLine.includes('#comment'), 'nginx map rule must strip # comment markers');

  const waf = generateCloudflareWaf(cfg, [hostileBot]);
  assert.ok(!waf.includes('{'), 'WAF must strip unsafe chars');
  assert.ok(!waf.includes('#comment'));
  assert.ok(!waf.includes('""'));

  const xml = generateRslLicenseXml(cfg, [hostileBot]);
  assert.ok(!xml.includes('\r'));
  assert.ok(!xml.includes('<Disallow'));
});
