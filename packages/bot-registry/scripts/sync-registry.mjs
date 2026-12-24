#!/usr/bin/env node
/**
 * Daily Official AI Bot IP CIDR Sync Script (SSRF-safe allowlisted HTTPS JSON feeds only).
 * Validates every CIDR prefix before updating packages/bot-registry/data/registry.json.
 * Designed to run inside .github/workflows/sync-bot-registry.yml and open a diff PR.
 */
import fs from 'node:fs';
import path from 'node:path';

const REGISTRY_PATH = path.resolve(
  process.cwd(),
  'packages',
  'bot-registry',
  'data',
  'registry.json',
);

const ALLOWED_FEEDS = {
  'oai-searchbot': 'https://openai.com/searchbot.json',
  'chatgpt-user': 'https://openai.com/chatgpt-user.json',
  gptbot: 'https://openai.com/gptbot.json',
  perplexitybot: 'https://www.perplexity.ai/perplexitybot.json',
  'perplexity-user': 'https://www.perplexity.ai/perplexity-user.json',
  googlebot: 'https://developers.google.com/static/crawling/ipranges/common-crawlers.json',
  'applebot-extended': 'https://search.developer.apple.com/applebot.json',
};

const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 5000;
const IPV4_CIDR_RE = /^(?:\d{1,3}\.){3}\d{1,3}\/(?:[0-9]|[12][0-9]|3[0-2])$/;
const IPV6_CIDR_RE = /^[0-9a-fA-F:]+\/(?:[0-9]|[1-9][0-9]|1[01][0-9]|12[0-8])$/;

function isValidCidr(value) {
  return typeof value === 'string' && (IPV4_CIDR_RE.test(value) || IPV6_CIDR_RE.test(value));
}

function extractPrefixes(payload) {
  const list = Array.isArray(payload?.prefixes) ? payload.prefixes : [];
  const found = [];
  for (const item of list) {
    if (isValidCidr(item?.ipv4Prefix)) found.push(item.ipv4Prefix);
    if (isValidCidr(item?.ipv6Prefix)) found.push(item.ipv6Prefix);
  }
  return Array.from(new Set(found)).sort();
}

async function fetchJsonFeed(url) {
  const res = await fetch(url, {
    method: 'GET',
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      accept: 'application/json',
      'user-agent': 'AITrafficGravityRegistrySync/1.0 (+https://aitrafficgravity.com)',
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  if (Buffer.byteLength(text, 'utf8') > MAX_BYTES) {
    throw new Error(`Feed exceeded ${MAX_BYTES} bytes cap`);
  }
  return JSON.parse(text);
}

const dryRun = process.argv.includes('--dry-run');
const current = JSON.parse(fs.readFileSync(REGISTRY_PATH, 'utf8'));
let updatedCount = 0;

for (const bot of current.bots) {
  const feedUrl = ALLOWED_FEEDS[bot.id];
  if (!feedUrl) continue;
  try {
    const json = await fetchJsonFeed(feedUrl);
    const prefixes = extractPrefixes(json);
    if (prefixes.length > 0) {
      // Keep deterministic sorted slice up to 64 prefixes in sampleCidrs if live feed succeeded
      const nextCidrs = prefixes.slice(0, 64);
      if (JSON.stringify(nextCidrs) !== JSON.stringify(bot.sampleCidrs)) {
        bot.sampleCidrs = nextCidrs;
        updatedCount += 1;
      }
      console.log(`SYNC ${bot.id}: ${prefixes.length} valid CIDR prefixes fetched.`);
    }
  } catch (err) {
    console.warn(`SKIP ${bot.id}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

if (updatedCount > 0 && !dryRun) {
  current.updatedAt = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(REGISTRY_PATH, JSON.stringify(current, null, 2) + '\n', 'utf8');
  console.log(`Updated ${updatedCount} bot entries in registry.json.`);
} else {
  console.log(`No registry changes written (updated=${updatedCount}, dryRun=${dryRun}).`);
}
