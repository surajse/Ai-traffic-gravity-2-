import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateCloudflareWaf,
  generateNginxConfig,
  generateRobotsTxt,
  generateRslLicenseXml,
  hasGooglebotBlockWarning,
} from './policy';
import { DEFAULT_POLICY_ACTIONS } from './bot-registry';

test('policy generators produce consistent rules across robots.txt, WAF, Nginx, and RSL', () => {
  const config = {
    domain: 'acme.com',
    rslRatePer1kUsd: 2.5,
    blockSpoofers: true,
    serveMarkdownToRetrieval: true,
    actions: {
      ...DEFAULT_POLICY_ACTIONS,
      gptbot: 'block' as const,
      'oai-searchbot': 'allow' as const,
      claudebot: 'rsl-paid' as const,
    },
  };

  const robots = generateRobotsTxt(config);
  assert.match(robots, /License: https:\/\/acme\.com\/license\.xml/);
  assert.match(robots, /User-agent: GPTBot\nDisallow: \//);
  assert.match(robots, /User-agent: OAI-SearchBot\nAllow: \//);

  const waf = generateCloudflareWaf(config);
  assert.match(waf, /gptbot/);
  assert.match(waf, /not cf\.client\.bot/);

  const nginx = generateNginxConfig(config);
  assert.match(nginx, /~\*GPTBot "block";/);
  assert.match(nginx, /return 403;/);

  const rsl = generateRslLicenseXml(config);
  assert.match(rsl, /amount-per-1k="2\.50"/);
  assert.match(rsl, /<prohibits type="usage">ai-train<\/prohibits>/);
  assert.equal(hasGooglebotBlockWarning(config), false);
});

test('flags warning when Googlebot is accidentally blocked', () => {
  assert.equal(
    hasGooglebotBlockWarning({
      domain: 'acme.com',
      rslRatePer1kUsd: 2,
      blockSpoofers: true,
      serveMarkdownToRetrieval: false,
      actions: { ...DEFAULT_POLICY_ACTIONS, googlebot: 'block' },
    }),
    true,
  );
});
