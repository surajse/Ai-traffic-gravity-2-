import test from 'node:test';
import assert from 'node:assert/strict';
import type { SubscriptionState } from '@aitrafficgravity/shared-types';
import {
  PLAN_CATALOG,
  buildDashboardCacheKey,
  checkRateLimitTokenBucket,
  computePolarHmacHex,
  createApiApp,
  createAuthConfig,
  createInitialSubscriptionState,
  getOrSetDashboardCache,
  resolveAllowedCorsOrigin,
  type BillingWebhookStore,
  type RedisCommandClient,
} from './index';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const SITE_ID = '22222222-2222-4222-8222-222222222222';
const WEBHOOK_SECRET = 'whsec_test_placeholder_secret_for_unit_tests';

function makeInMemoryBillingStore(): BillingWebhookStore {
  const subs = new Map<string, SubscriptionState>();
  const events = new Set<string>();
  return {
    async withTransaction(orgId, fn) {
      return fn({
        async hasProcessedEvent(externalEventId) {
          return events.has(externalEventId);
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

test('PLAN_CATALOG enforces locked USD pricing tiers', () => {
  assert.equal(PLAN_CATALOG.free.priceDisplay, '$0');
  assert.equal(PLAN_CATALOG.pro.priceDisplay, '$29');
  assert.equal(PLAN_CATALOG.growth.priceDisplay, '$99');
  assert.equal(PLAN_CATALOG.agency.priceDisplay, '$249');
  assert.equal(PLAN_CATALOG.enterprise.priceDisplay, '$999+');
});

test('Better Auth config fails closed on missing/weak env and disables email/password', () => {
  assert.throws(() => createAuthConfig({}));
  const cfg = createAuthConfig({
    BETTER_AUTH_SECRET: 's'.repeat(32),
    APP_URL: 'https://app.aitrafficgravity.com',
    GITHUB_CLIENT_ID: 'gh-id',
    GITHUB_CLIENT_SECRET: 'gh-secret',
    GOOGLE_CLIENT_ID: 'google-id',
    GOOGLE_CLIENT_SECRET: 'google-secret',
    ALLOWED_ORIGINS: 'https://app.aitrafficgravity.com, *',
  });
  assert.equal(cfg.emailAndPassword.enabled, false);
  assert.deepEqual(cfg.trustedOrigins, ['https://app.aitrafficgravity.com']);
  assert.equal(resolveAllowedCorsOrigin('*', ['https://app.aitrafficgravity.com']), null);
  assert.equal(
    resolveAllowedCorsOrigin('https://evil.example', ['https://app.aitrafficgravity.com']),
    null,
  );
});

test('protected /v1/control/session enforces auth (401) and explicit CORS origin', async () => {
  const unauthApp = createApiApp({
    allowedOrigins: ['https://app.aitrafficgravity.com'],
  });
  const res401 = await unauthApp.request('http://localhost/v1/control/session', {
    headers: { origin: 'https://evil.example' },
  });
  assert.equal(res401.status, 401);
  assert.equal(res401.headers.get('access-control-allow-origin'), null);

  const authApp = createApiApp({
    allowedOrigins: ['https://app.aitrafficgravity.com'],
    resolveSession: async () => ({
      userId: 'user-1',
      orgId: ORG_ID,
      role: 'owner',
      email: 'owner@example.com',
    }),
  });
  const res200 = await authApp.request('http://localhost/v1/control/session', {
    headers: { origin: 'https://app.aitrafficgravity.com' },
  });
  assert.equal(res200.status, 200);
  assert.equal(res200.headers.get('access-control-allow-origin'), 'https://app.aitrafficgravity.com');
  assert.equal(res200.headers.get('access-control-allow-credentials'), 'true');
});

test('Upstash dashboard cache uses 300s TTL scoped by orgId/siteId and token bucket fails open on outage', async () => {
  const store = new Map<string, { val: string; ttl: number }>();
  const mockRedis: RedisCommandClient = {
    async get(k) {
      return store.get(k)?.val ?? null;
    },
    async set(k, v, ttl) {
      store.set(k, { val: v, ttl });
    },
    async eval() {
      return [0, 0, Date.now() + 5000];
    },
  };

  const keyA = buildDashboardCacheKey({ orgId: ORG_ID, siteId: SITE_ID, range: '7d' });
  const keyB = buildDashboardCacheKey({ orgId: 'other-org', siteId: SITE_ID, range: '7d' });
  assert.notEqual(keyA, keyB);

  let loads = 0;
  const first = await getOrSetDashboardCache(mockRedis, keyA, async () => {
    loads += 1;
    return { totalBotHits: 42 };
  });
  const second = await getOrSetDashboardCache(mockRedis, keyA, async () => {
    loads += 1;
    return { totalBotHits: 999 };
  });
  assert.equal(loads, 1);
  assert.equal(first.cacheHit, false);
  assert.equal(second.cacheHit, true);
  assert.equal(second.data.totalBotHits, 42);
  assert.equal(store.get(keyA)?.ttl, 300);

  const denied = await checkRateLimitTokenBucket(mockRedis, {
    keyHashHex: 'a'.repeat(64),
    capacity: 10,
    refillPerSecond: 2,
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.remaining, 0);

  const outageRedis: RedisCommandClient = {
    async get() {
      throw new Error('timeout');
    },
    async set() {
      throw new Error('timeout');
    },
    async eval() {
      throw new Error('timeout');
    },
  };
  const failOpen = await checkRateLimitTokenBucket(outageRedis, {
    keyHashHex: 'a'.repeat(64),
    capacity: 10,
    refillPerSecond: 2,
  });
  assert.equal(failOpen.allowed, true);
  assert.equal(failOpen.failOpen, true);
});

test('POST /v1/webhooks/polar verifies HMAC, rejects bad/stale signatures, replays idempotently, and blocks illegal transitions', async () => {
  const store = makeInMemoryBillingStore();
  const app = createApiApp({
    polarWebhookSecret: WEBHOOK_SECRET,
    billingStore: store,
  });
  const nowSec = Math.floor(Date.now() / 1000);

  const sign = async (body: string, ts: number, id: string, secret = WEBHOOK_SECRET) => {
    const hex = await computePolarHmacHex(body, String(ts), secret, id);
    return {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': String(ts),
      'webhook-signature': `v1,${hex}`,
    };
  };

  const activateBody = JSON.stringify({
    id: 'evt_activate_1',
    type: 'subscription.active',
    timestamp: new Date(nowSec * 1000).toISOString(),
    data: { id: 'sub_1', metadata: { org_id: ORG_ID, plan: 'pro' } },
  });

  // Bad signature -> 401
  const badSig = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: await sign(activateBody, nowSec, 'evt_activate_1', 'wrong_secret'),
    body: activateBody,
  });
  assert.equal(badSig.status, 401);

  // Stale timestamp (>5 min) -> 401
  const stale = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: await sign(activateBody, nowSec - 600, 'evt_activate_1'),
    body: activateBody,
  });
  assert.equal(stale.status, 401);

  // Valid activation -> 200 applied: true
  const ok = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: await sign(activateBody, nowSec, 'evt_activate_1'),
    body: activateBody,
  });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), {
    ok: true,
    applied: true,
    plan: 'pro',
    subscriptionStatus: 'active',
  });

  // Duplicate replay -> 200 applied: false (idempotent)
  const replay = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: await sign(activateBody, nowSec, 'evt_activate_1'),
    body: activateBody,
  });
  assert.equal(replay.status, 200);
  const replayJson = (await replay.json()) as { applied: boolean; reason: string };
  assert.equal(replayJson.applied, false);
  assert.equal(replayJson.reason, 'duplicate_event');

  // Cancel -> 200 free/canceled
  const cancelBody = JSON.stringify({
    id: 'evt_cancel_1',
    type: 'subscription.canceled',
    timestamp: new Date(nowSec * 1000).toISOString(),
    data: { id: 'sub_1', metadata: { org_id: ORG_ID, plan: 'pro' } },
  });
  const canceled = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: await sign(cancelBody, nowSec, 'evt_cancel_1'),
    body: cancelBody,
  });
  assert.equal(canceled.status, 200);
  const cancelJson = (await canceled.json()) as { plan: string; subscriptionStatus: string };
  assert.equal(cancelJson.plan, 'free');
  assert.equal(cancelJson.subscriptionStatus, 'canceled');

  // Illegal transition: canceled -> order.paid (renewal) without reactivation -> 409
  const renewAfterCancel = JSON.stringify({
    id: 'evt_renew_illegal',
    type: 'order.paid',
    timestamp: new Date(nowSec * 1000).toISOString(),
    data: { id: 'sub_1', metadata: { org_id: ORG_ID, plan: 'pro' } },
  });
  const illegal = await app.request('http://localhost/v1/webhooks/polar', {
    method: 'POST',
    headers: await sign(renewAfterCancel, nowSec, 'evt_renew_illegal'),
    body: renewAfterCancel,
  });
  assert.equal(illegal.status, 409);
});
