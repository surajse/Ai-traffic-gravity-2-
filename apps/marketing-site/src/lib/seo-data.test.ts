import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCanonicalPath,
  safeHttpsUrl,
  serializeJsonLd,
} from './seo-data';

test('hostile regression: serializeJsonLd neutralizes script breakout and line separators', () => {
  const payload = {
    '@type': 'FAQPage',
    evil: '</script><script>alert(1)</script>&\u2028\u2029',
  };
  const serialized = serializeJsonLd(payload);
  assert.ok(!serialized.includes('</script>'));
  assert.ok(!serialized.includes('<'));
  assert.ok(!serialized.includes('>'));
  assert.ok(!serialized.includes('\u2028'));
  assert.ok(!serialized.includes('\u2029'));
  const parsed = JSON.parse(serialized) as { evil: string };
  assert.equal(parsed.evil, payload.evil);
});

test('hostile regression: normalizeCanonicalPath and safeHttpsUrl reject traversal and unsafe schemes', () => {
  assert.equal(normalizeCanonicalPath('/bots/gptbot/'), '/bots/gptbot/');
  assert.equal(normalizeCanonicalPath('bots/gptbot'), '/bots/gptbot');
  assert.equal(normalizeCanonicalPath('https://evil.com/phish?x=1#y'), '/');
  assert.equal(normalizeCanonicalPath('/../etc/passwd'), '/');
  assert.equal(normalizeCanonicalPath('/bots/?x=1'), '/bots/');

  assert.equal(safeHttpsUrl('https://openai.com/gptbot.json'), 'https://openai.com/gptbot.json');
  assert.equal(safeHttpsUrl('javascript:alert(1)'), '#');
  assert.equal(safeHttpsUrl('http://insecure.example/feed.json'), '#');
  assert.equal(safeHttpsUrl('data:text/html,<script>alert(1)</script>'), '#');
});
