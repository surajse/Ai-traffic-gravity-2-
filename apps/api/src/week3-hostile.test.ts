import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { SubscriptionState } from '@aitrafficgravity/shared-types';
import {
  buildDashboardCacheKey,
  checkRateLimitTokenBucket,
  computePolarHmacHex,
  createApiApp,
  createAuthConfig,
  createInitialSubscriptionState,
  createPolarBillingProvider,
  createUpstashRestClient,
  resolveAllowedCorsOrigin,
  type BillingWebhookStore,
  type RedisCommandClient,
} from './index';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const SITE_A = '22222222-2222-4222-8222-222222222222';
const WEBHOOK_SECRET = 'whsec_hostile_test_secret_placeholder_12345';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'apps',
  'api',
  'src',
  'db',
  'migrations',
  '0001_init_rls.sql',
);
const COMPOSE_PATH = path.resolve(process.cwd(), 'infra', 'docker-compose.yml');
const SERVER_PATH = path.resolve(process.cwd(), 'apps', 'api', 'src', 'server.ts');

function makeBillingStore(): BillingWebhookStore {
  const subs = new Map<string, SubscriptionState>();
  const events = new Set<string>();
  return {
    async withTransaction(orgId, fn) {
      return fn({
        async hasProcessedEvent(id) {
          return events.has(id);
        },
        async getSubscription(id) {
          return subs.get(id) ?? createInitialSubscriptionState(id);
        },
        async saveSubscriptionAndRecordEvent({ state, externalEventId }) {
          if (events.has(externalEventId)) return 'duplicate';
          events.add(externalEventId);
          subs.set(orgId, state);
          return 'inserted';
        },
      });
    },
  };
}

test('F1 regression: 0001_init_rls.sql enforces composite tenant FKs and NULLIF for empty app.current_org_id', () => {
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  assert.match(
    sql,
    /UNIQUE\s*\(\s*org_id\s*,\s*id\s*\)/i,
    'sites must expose UNIQUE (org_id, id) for composite tenant FKs',
  );
  for (const table of ['api_keys', 'policies', 'daily_site_rollups']) {
    assert.match(
      sql,
      new RegExp(`CREATE TABLE IF NOT EXISTS ${table}[\\s\\S]*?FOREIGN KEY\\s*\\(\\s*org_id\\s*,\\s*site_id\\s*\\)\\s*REFERENCES sites\\s*\\(\\s*org_id\\s*,\\s*id\\s*\\)`, 'i'),
      `${table} must enforce composite FOREIGN KEY (org_id, site_id) REFERENCES sites(org_id, id)`,
    );
  }
  const nullifMatches = sql.match(/NULLIF\(current_setting\('app\.current_org_id',\s*true\),\s*''\)::uuid/gi) ?? [];
  assert.equal(
    nullifMatches.length,
    16,
    'all 8 tenant RLS policies must wrap current_setting in NULLIF(..., \'\')::uuid for both USING and WITH CHECK',
  );
});

test('F2 regression: auth rejects whitespace/non-HTTP env, malformed origins, forged role/orgId, and enforces CORS preflight & CSRF origin check', async () => {
  // Whitespace secret & non-http APP_URL must fail closed
  assert.throws(() =>
    createAuthConfig({
      BETTER_AUTH_SECRET: ' '.repeat(32),
      APP_URL: 'https://app.aitrafficgravity.com',
      GITHUB_CLIENT_ID: 'gh',
      GITHUB_CLIENT_SECRET: 'ghs',
      GOOGLE_CLIENT_ID: 'gg',
      GOOGLE_CLIENT_SECRET: 'ggs',
    }),
  );
  assert.throws(() =>
    createAuthConfig({
      BETTER_AUTH_SECRET: 's'.repeat(32),
      APP_URL: 'javascript:alert(1)',
      GITHUB_CLIENT_ID: 'gh',
      GITHUB_CLIENT_SECRET: 'ghs',
      GOOGLE_CLIENT_ID: 'gg',
      GOOGLE_CLIENT_SECRET: 'ggs',
    }),
  );
  // Wildcard-only ALLOWED_ORIGINS must fail closed (throw) rather than silently produce []
  assert.throws(() =>
    createAuthConfig({
      BETTER_AUTH_SECRET: 's'.repeat(32),
      APP_URL: 'https://app.aitrafficgravity.com',
      GITHUB_CLIENT_ID: 'gh',
      GITHUB_CLIENT_SECRET: 'ghs',
      GOOGLE_CLIENT_ID: 'gg',
      GOOGLE_CLIENT_SECRET: 'ggs',
      ALLOWED_ORIGINS: '*, https://*.evil.example',
    }),
  );

  // Origin normalization / exact matching
  assert.equal(
    resolveAllowedCorsOrigin('https://app.aitrafficgravity.com/', ['https://app.aitrafficgravity.com']),
    null,
  );
  assert.equal(
    resolveAllowedCorsOrigin('https://evil-aitrafficgravity.com', ['https://app.aitrafficgravity.com']),
    null,
  );

  // Forged invalid role / non-UUID orgId must fail closed with 401
  const badRoleApp = createApiApp({
    allowedOrigins: ['https://app.aitrafficgravity.com'],
    resolveSession: async () => ({
      userId: 'user-1',
      orgId: 'not-a-uuid',
      role: 'superadmin' as never,
      email: 'attacker@example.com',
    }),
  });
  const badRoleRes = await badRoleApp.request('http://localhost/v1/control/session');
  assert.equal(badRoleRes.status, 401);

  // Valid session app: OPTIONS preflight + CSRF origin rejection on mutation
  const app = createApiApp({
    allowedOrigins: ['https://app.aitrafficgravity.com'],
    resolveSession: async () => ({
      userId: 'user-1',
      orgId: ORG_A,
      role: 'owner',
      email: 'owner@example.com',
    }),
  });
  const preflightOk = await app.request('http://localhost/v1/control/session', {
    method: 'OPTIONS',
    headers: { origin: 'https://app.aitrafficgravity.com' },
  });
  assert.equal(preflightOk.status, 204);
  assert.equal(preflightOk.headers.get('access-control-allow-origin'), 'https://app.aitrafficgravity.com');
  assert.ok(preflightOk.headers.get('access-control-allow-methods')?.includes('GET'));

  const preflightBad = await app.request('http://localhost/v1/control/session', {
    method: 'OPTIONS',
    headers: { origin: 'https://evil-aitrafficgravity.com' },
  });
  assert.equal(preflightBad.status, 403);
  assert.equal(preflightBad.headers.get('access-control-allow-origin'), null);

  const csrfMutation = await app.request('http://localhost/v1/control/session', {
    method: 'POST',
    headers: { origin: 'https://evil-aitrafficgravity.com' },
  });
  assert.equal(csrfMutation.status, 403);
});

test('F3 regression: cache keys prevent delimiter collisions, Lua guards backward clock skew, and Upstash caps body size', async () => {
  // Delimiter collision attack
  const k1 = buildDashboardCacheKey({ orgId: 'org1:site1', siteId: '7d', range: 'x' });
  const k2 = buildDashboardCacheKey({ orgId: 'org1', siteId: 'site1', range: '7d', queryTag: 'x' });
  assert.notEqual(k1, k2, 'colon inside orgId/siteId must never collide with delimiter');

  // Punctuation collapse collision
  const k3 = buildDashboardCacheKey({ orgId: 'org/1', siteId: SITE_A, range: '7d' });
  const k4 = buildDashboardCacheKey({ orgId: 'org_1', siteId: SITE_A, range: '7d' });
  assert.notEqual(k3, k4, 'distinct punctuation must not collapse to identical key');

  // Empty orgId must fail closed
  assert.throws(() => buildDashboardCacheKey({ orgId: '   ', siteId: SITE_A, range: '7d' }));

  // Token bucket Lua must preserve monotonic lastTs on backward clock skew and use HSET
  let capturedScript = '';
  const mockRedis: RedisCommandClient = {
    async get() {
      return null;
    },
    async set() {},
    async eval(script) {
      capturedScript = script;
      return [1, 9, Date.now() + 1000];
    },
  };
  await checkRateLimitTokenBucket(mockRedis, {
    keyHashHex: 'a'.repeat(64),
    capacity: 10,
    refillPerSecond: Number.NaN,
  });
  assert.match(capturedScript, /math\.max\(\s*lastTs\s*,\s*nowMs\s*\)/);
  assert.match(capturedScript, /redis\.call\('HSET'/);
  assert.doesNotMatch(capturedScript, /redis\.call\('HMSET'/);

  // Upstash REST client must reject oversized response bodies
  const bigClient = createUpstashRestClient({
    restUrl: 'https://redis.example.test',
    restToken: 'tok',
    fetchImpl: async () =>
      new Response(JSON.stringify({ result: 'x'.repeat(2 * 1024 * 1024) }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
  });
  await assert.rejects(() => bigClient.get('k'), /exceeds/i);
});

test('F4 regression: Polar webhook enforces v1 signature prefix, strict ISO timestamp, explicit plan on paid events, and HTTPS returnUrl', async () => {
  const provider = createPolarBillingProvider();
  const store = makeBillingStore();
  const app = createApiApp({ polarWebhookSecret: WEBHOOK_SECRET, billingStore: store });
  const nowSec = Math.floor(Date.now() / 1000);

  const validBody = JSON.stringify({
    id: 'evt_prefix_test',
    type: 'subscription.active',
    timestamp: new Date(nowSec * 1000).toISOString(),
    data: { id: 'sub_1', metadata: { org_id: ORG_A, plan: 'pro' } },
  });
  const goodHex = await computePolarHmacHex(validBody, String(nowSec), WEBHOOK_SECRET, 'evt_prefix_test');

  // Unknown version prefix (v0, / v2,) must NOT pass
  const badPrefixRes = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': 'evt_prefix_test',
      'webhook-timestamp': String(nowSec),
      'webhook-signature': `v0,${goodHex}`,
    },
    body: validBody,
  });
  assert.equal(badPrefixRes.status, 401);

  // Malformed ISO timestamp in payload must return 400
  const badIsoBody = JSON.stringify({
    id: 'evt_bad_iso',
    type: 'subscription.active',
    timestamp: 'not-a-valid-date',
    data: { id: 'sub_1', metadata: { org_id: ORG_A, plan: 'pro' } },
  });
  const badIsoHex = await computePolarHmacHex(badIsoBody, String(nowSec), WEBHOOK_SECRET, 'evt_bad_iso');
  const badIsoRes = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': 'evt_bad_iso',
      'webhook-timestamp': String(nowSec),
      'webhook-signature': `v1,${badIsoHex}`,
    },
    body: badIsoBody,
  });
  assert.equal(badIsoRes.status, 400);

  // Missing metadata.plan on paid/active event must return 400 instead of silently defaulting to 'pro'
  const missingPlanBody = JSON.stringify({
    id: 'evt_no_plan',
    type: 'subscription.active',
    timestamp: new Date(nowSec * 1000).toISOString(),
    data: { id: 'sub_1', metadata: { org_id: ORG_A } },
  });
  const missingPlanHex = await computePolarHmacHex(
    missingPlanBody,
    String(nowSec),
    WEBHOOK_SECRET,
    'evt_no_plan',
  );
  const missingPlanRes = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'webhook-id': 'evt_no_plan',
      'webhook-timestamp': String(nowSec),
      'webhook-signature': `v1,${missingPlanHex}`,
    },
    body: missingPlanBody,
  });
  assert.equal(missingPlanRes.status, 400);

  // Non-HTTPS returnUrl (e.g. javascript:) must be rejected
  await assert.rejects(
    () =>
      provider.createCheckoutUrl({
        orgId: ORG_A,
        plan: 'pro',
        returnUrl: 'javascript:alert(1)',
      }),
    /https/i,
  );
});

test('F5 & F6 regression: server.ts bounds incoming body streaming & timeouts, and docker-compose.yml passes REDIS_PASSWORD + container hardening', () => {
  const serverSrc = fs.readFileSync(SERVER_PATH, 'utf8');
  assert.match(serverSrc, /MAX_WEBHOOK_BYTES|maxBytes/);
  assert.match(serverSrc, /413/);
  assert.match(serverSrc, /requestTimeout/);
  assert.match(serverSrc, /headersTimeout/);
  assert.match(serverSrc, /SIGTERM/);
  assert.match(serverSrc, /headersSent/);
  assert.match(serverSrc, /getSetCookie/);

  const composeSrc = fs.readFileSync(COMPOSE_PATH, 'utf8');
  assert.match(composeSrc, /REDISCLI_AUTH/);
  assert.doesNotMatch(composeSrc, /redis-cli\s+-a\s+/);
  assert.match(composeSrc, /cap_drop:\s*\n\s*-\s*ALL/);
  assert.match(composeSrc, /no-new-privileges:true/);
});
