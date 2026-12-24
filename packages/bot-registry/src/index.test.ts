import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOT_REGISTRY,
  BotRegistryEntrySchema,
  OFFICIAL_JSON_FEEDS,
  findBotByToken,
} from './index';

const REQUIRED_OPERATORS = [
  'OpenAI',
  'Anthropic',
  'Perplexity',
  'Google',
  'Meta',
  'Apple',
  'Cohere',
  'Mistral',
];

const IPV4_CIDR_RE = /^(?:\d{1,3}\.){3}\d{1,3}\/(?:[0-9]|[12][0-9]|3[0-2])$/;
const IPV6_CIDR_RE = /^[0-9a-fA-F:]+\/(?:[0-9]|[1-9][0-9]|1[01][0-9]|12[0-8])$/;

test('bot registry includes all 8 required AI operators and valid schema entries', () => {
  const operators = new Set(BOT_REGISTRY.map((b) => b.operator));
  for (const required of REQUIRED_OPERATORS) {
    assert.ok(operators.has(required), `Missing required operator: ${required}`);
  }

  for (const entry of BOT_REGISTRY) {
    const parsed = BotRegistryEntrySchema.safeParse(entry);
    assert.equal(parsed.success, true, `Invalid registry entry: ${entry.id}`);
    assert.ok(entry.officialFeedUrl.startsWith('https://'));
    for (const cidr of entry.sampleCidrs) {
      assert.ok(
        IPV4_CIDR_RE.test(cidr) || IPV6_CIDR_RE.test(cidr),
        `Invalid CIDR syntax for ${entry.id}: ${cidr}`,
      );
    }
  }
});

test('official JSON feed map uses strictly https URLs and matches registry IDs', () => {
  const ids = new Set(BOT_REGISTRY.map((b) => b.id));
  for (const [id, url] of Object.entries(OFFICIAL_JSON_FEEDS)) {
    assert.ok(ids.has(id), `Feed ID not found in registry: ${id}`);
    assert.ok(url.startsWith('https://'), `Feed must use https:// ${url}`);
  }
});

test('findBotByToken resolves case-insensitive user agents accurately', () => {
  assert.equal(findBotByToken('MistralAI-User/1.0')?.operator, 'Mistral');
  assert.equal(findBotByToken('cohere-ai crawler')?.operator, 'Cohere');
  assert.equal(findBotByToken('Mozilla/5.0 Safari/605'), null);
});
