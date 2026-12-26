import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_POLICY_ACTIONS } from '@aitrafficgravity/bot-registry';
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
