import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE_SVG_HEADERS,
  computeBadgeTier,
  escapeXml,
  formatCompactCount,
  renderVerifiedBotBadgeSvg,
  safeBadgeOrigin,
  sanitizeBadgeDomain,
} from './badge';

test('escapeXml encodes special XML characters and strips control chars', () => {
  assert.equal(
    escapeXml('<script>alert("x" & \'y\')</script>\x00\x07'),
    '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;',
  );
});

test('sanitizeBadgeDomain accepts safe hostnames and rejects XSS/traversal/CRLF payloads', () => {
  assert.equal(sanitizeBadgeDomain('Example.COM.svg'), 'example.com');
  assert.equal(sanitizeBadgeDomain('docs.aitrafficgravity.com'), 'docs.aitrafficgravity.com');
  assert.equal(sanitizeBadgeDomain('<script>alert(1)</script>'), null);
  assert.equal(sanitizeBadgeDomain('../etc/passwd'), null);
  assert.equal(sanitizeBadgeDomain('evil.com\r\nX-Injected: 1'), null);
  assert.equal(sanitizeBadgeDomain('a..b.com'), null);
});

test('renderVerifiedBotBadgeSvg emits valid script-free XML and escapes label input', () => {
  const rendered = renderVerifiedBotBadgeSvg({
    domain: 'aitrafficgravity.com',
    verifiedHits: 12_450,
    verifiedPct: 82.4,
    status: 'verified',
    style: 'flat',
    label: 'Bot<Trust>&"1"',
  });

  assert.equal(rendered.tier, 'Gold');
  assert.equal(rendered.height, 24);
  assert.ok(rendered.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(rendered.svg.endsWith('</svg>'));
  assert.ok(!rendered.svg.includes('<script'));
  assert.ok(!rendered.svg.includes('<foreignObject'));
  assert.ok(!rendered.svg.includes('onload='));
  assert.ok(!rendered.svg.includes('href='));
  assert.ok(rendered.svg.includes('&lt;Trust&gt;&amp;&quot;1&quot;'));
  assert.ok(BADGE_SVG_HEADERS['content-type']?.includes('image/svg+xml'));
  assert.ok(BADGE_SVG_HEADERS['cache-control']?.includes('max-age=300'));
  assert.equal(BADGE_SVG_HEADERS['x-content-type-options'], 'nosniff');
});

test('formatCompactCount and computeBadgeTier return deterministic tiers', () => {
  assert.equal(formatCompactCount(0), '0');
  assert.equal(formatCompactCount(250), '250');
  assert.equal(formatCompactCount(1_500), '1.5K');
  assert.equal(formatCompactCount(2_000_000), '2M');
  assert.equal(computeBadgeTier(150_000, 88), 'Platinum');
  assert.equal(computeBadgeTier(15_000, 75), 'Gold');
  assert.equal(computeBadgeTier(1_200, 65), 'Silver');
  assert.equal(computeBadgeTier(250, 71.4), 'Verified');
  assert.equal(computeBadgeTier(10, 50), 'Active');
});

test('hostile regression: sanitizeBadgeDomain rejects label-hyphen, IPv4, and >63-char DNS labels', () => {
  const rejected = [
    '-bad.example.com',
    'foo.-bar.com',
    'foo.bar-.com',
    '127.0.0.1',
    '169.254.169.254',
    `${'a'.repeat(64)}.example.com`,
    'singlelabel',
  ];
  for (const input of rejected) {
    assert.equal(sanitizeBadgeDomain(input), null, `expected null for ${input}`);
  }
});

test('hostile regression: safeBadgeOrigin allows https/localhost and rejects unsafe schemes or credentials', () => {
  assert.equal(safeBadgeOrigin('https://aitrafficgravity.com/extra?x=1'), 'https://aitrafficgravity.com');
  assert.equal(safeBadgeOrigin('http://localhost:3000/foo'), 'http://localhost:3000');
  assert.equal(safeBadgeOrigin('http://127.0.0.1:3000'), 'http://127.0.0.1:3000');
  assert.equal(safeBadgeOrigin('javascript:alert(1)//'), 'https://aitrafficgravity.com');
  assert.equal(safeBadgeOrigin('http://evil.example.com'), 'https://aitrafficgravity.com');
  assert.equal(safeBadgeOrigin('https://user:pass@evil.example.com'), 'https://aitrafficgravity.com');
  assert.equal(safeBadgeOrigin('https://evil.com" onclick="alert(1)'), 'https://aitrafficgravity.com');
});
