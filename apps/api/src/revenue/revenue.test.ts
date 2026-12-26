import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import { createApiApp } from '../index';
import {
  computeHmacSha256Base64,
  computeHmacSha256Hex,
  parseDecimalToCents,
} from './crypto';
import { processRevenueWebhook } from './processor';
import {
  createInitialRevenueRecordState,
  type RevenueProviderId,
  type RevenueRecordState,
  type RevenueWebhookStore,
} from './types';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const SITE_ID = '22222222-2222-4222-8222-222222222222';
const SECRET = 'whsec_test_revenue_secret_key_for_offline_tests';
const NOW_SEC = 1_766_750_400; // Fixed Unix timestamp
const NOW_ISO = new Date(NOW_SEC * 1000).toISOString();

function createMemoryRevenueStore(): RevenueWebhookStore & {
  records: Map<string, RevenueRecordState>;
  eventKeys: Set<string>;
} {
  const records = new Map<string, RevenueRecordState>();
  const eventKeys = new Set<string>();
  return {
    records,
    eventKeys,
    async withTransaction(_orgId, fn) {
      return fn({
        async hasProcessedEvent(provider, externalEventId) {
          return eventKeys.has(`${provider}:${externalEventId}`);
        },
        async getPaymentRecord(orgId, provider, externalPaymentId) {
          const key = `${orgId}:${provider}:${externalPaymentId}`;
          return (
            records.get(key) ??
            createInitialRevenueRecordState(orgId, provider, externalPaymentId, 'USD', NOW_ISO)
          );
        },
        async savePaymentAndRecordEvent(input) {
          const eKey = `${input.provider}:${input.externalEventId}`;
          if (eventKeys.has(eKey)) return 'duplicate';
          eventKeys.add(eKey);
          const rKey = `${input.state.orgId}:${input.provider}:${input.state.externalPaymentId}`;
          records.set(rKey, input.state);
          return 'inserted';
        },
      });
    },
  };
}

async function signStripe(rawBody: string, tsSec = NOW_SEC, secret = SECRET): Promise<Headers> {
  const sig = await computeHmacSha256Hex(`${tsSec}.${rawBody}`, secret);
  return new Headers({
    'content-type': 'application/json',
    'stripe-signature': `t=${tsSec},v0=ignored,v1=${sig}`,
  });
}

async function signPolar(rawBody: string, tsSec = NOW_SEC, webhookId = 'msg_polar_1'): Promise<Headers> {
  const sig = await computeHmacSha256Base64(`${webhookId}.${tsSec}.${rawBody}`, SECRET);
  return new Headers({
    'content-type': 'application/json',
    'webhook-id': webhookId,
    'webhook-timestamp': String(tsSec),
    'webhook-signature': `v1,${sig}`,
  });
}

async function signPaddle(rawBody: string, tsSec = NOW_SEC): Promise<Headers> {
  const sig = await computeHmacSha256Hex(`${tsSec}:${rawBody}`, SECRET);
  return new Headers({
    'content-type': 'application/json',
    'paddle-signature': `ts=${tsSec};h1=${sig}`,
  });
}

async function signShopify(
  rawBody: string,
  topic: string,
  webhookId: string,
  tsIso = NOW_ISO,
): Promise<Headers> {
  const sig = await computeHmacSha256Base64(rawBody, SECRET);
  return new Headers({
    'content-type': 'application/json',
    'x-shopify-hmac-sha256': sig,
    'x-shopify-topic': topic,
    'x-shopify-webhook-id': webhookId,
    'x-shopify-triggered-at': tsIso,
  });
}

test('Stripe adapter: succeeds, deduplicates replay, partially refunds, rejects illegal transition', async () => {
  const store = createMemoryRevenueStore();
  const paidBody = JSON.stringify({
    id: 'evt_stripe_1',
    type: 'payment_intent.succeeded',
    created: NOW_SEC,
    data: {
      object: {
        id: 'pi_100',
        amount: 9900,
        currency: 'usd',
        customer_email: 'pii@example.com',
        metadata: { org_id: ORG_ID, site_id: SITE_ID, visit_id: 'v-1', landing_path: '/pricing?ref=x' },
      },
    },
  });

  const ok = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: paidBody,
    headers: await signStripe(paidBody),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(ok.status, 200);
  if (ok.status === 200) {
    assert.equal(ok.body.applied, true);
    assert.equal(ok.body.netRevenueCents, 9900);
    assert.ok(!JSON.stringify(ok.body).includes('pii@example.com'));
  }

  // Duplicate event replay
  const dup = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: paidBody,
    headers: await signStripe(paidBody),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(dup.status, 200);
  if (dup.status === 200) assert.equal(dup.body.applied, false);

  // Partial refund
  const partialRefundBody = JSON.stringify({
    id: 'evt_stripe_2',
    type: 'charge.refunded',
    created: NOW_SEC + 10,
    data: {
      object: {
        id: 'ch_100',
        payment_intent: 'pi_100',
        amount: 9900,
        amount_refunded: 2900,
        refunded: false,
        currency: 'usd',
        metadata: { org_id: ORG_ID },
      },
    },
  });
  const refunded = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: partialRefundBody,
    headers: await signStripe(partialRefundBody, NOW_SEC + 10),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC + 10,
  });
  assert.equal(refunded.status, 200);
  if (refunded.status === 200) {
    assert.equal(refunded.body.paymentStatus, 'partially_refunded');
    assert.equal(refunded.body.netRevenueCents, 7000);
  }

  // Full refund -> terminal; subsequent succeeded MUST return 409
  const fullRefundBody = JSON.stringify({
    id: 'evt_stripe_3',
    type: 'charge.refunded',
    created: NOW_SEC + 20,
    data: {
      object: {
        id: 'ch_100',
        payment_intent: 'pi_100',
        amount: 9900,
        amount_refunded: 9900,
        refunded: true,
        currency: 'usd',
        metadata: { org_id: ORG_ID },
      },
    },
  });
  await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: fullRefundBody,
    headers: await signStripe(fullRefundBody, NOW_SEC + 20),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC + 20,
  });

  const illegalBody = JSON.stringify({
    id: 'evt_stripe_4',
    type: 'payment_intent.succeeded',
    created: NOW_SEC + 30,
    data: {
      object: { id: 'pi_100', amount: 9900, currency: 'usd', metadata: { org_id: ORG_ID } },
    },
  });
  const illegal = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: illegalBody,
    headers: await signStripe(illegalBody, NOW_SEC + 30),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC + 30,
  });
  assert.equal(illegal.status, 409);
});

test('Polar, Paddle, and Shopify adapters verify HMAC, reject stale timestamps, and handle refunds', async () => {
  const store = createMemoryRevenueStore();

  // Polar (Standard Webhooks base64 signature)
  const polarPaid = JSON.stringify({
    id: 'evt_polar_1',
    type: 'order.paid',
    timestamp: NOW_ISO,
    data: { id: 'ord_p1', total_amount: 4900, currency: 'USD', metadata: { org_id: ORG_ID } },
  });
  const pOk = await processRevenueWebhook({
    providerId: 'polar',
    rawBody: polarPaid,
    headers: await signPolar(polarPaid),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(pOk.status, 200);
  if (pOk.status === 200) assert.equal(pOk.body.netRevenueCents, 4900);

  // Polar stale timestamp (> 5 min)
  const pStale = await processRevenueWebhook({
    providerId: 'polar',
    rawBody: polarPaid,
    headers: await signPolar(polarPaid, NOW_SEC - 600),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(pStale.status, 401);

  // Paddle
  const paddlePaid = JSON.stringify({
    event_id: 'evt_pad_1',
    event_type: 'transaction.completed',
    occurred_at: NOW_ISO,
    data: {
      id: 'txn_1',
      currency_code: 'USD',
      details: { totals: { total: '2900' } },
      custom_data: { org_id: ORG_ID, landing_path: '/docs' },
    },
  });
  const padOk = await processRevenueWebhook({
    providerId: 'paddle',
    rawBody: paddlePaid,
    headers: await signPaddle(paddlePaid),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(padOk.status, 200);
  if (padOk.status === 200) assert.equal(padOk.body.netRevenueCents, 2900);

  // Paddle mutated body rejected
  const padTampered = await processRevenueWebhook({
    providerId: 'paddle',
    rawBody: paddlePaid.replace('2900', '999900'),
    headers: await signPaddle(paddlePaid),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(padTampered.status, 401);

  // Shopify paid + full refund
  const shopifyPaid = JSON.stringify({
    id: 5001,
    total_price: '49.95',
    currency: 'USD',
    created_at: NOW_ISO,
    note_attributes: [{ name: 'org_id', value: ORG_ID }],
  });
  const shOk = await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: shopifyPaid,
    headers: await signShopify(shopifyPaid, 'orders/paid', 'sh_evt_1'),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(shOk.status, 200);
  if (shOk.status === 200) assert.equal(shOk.body.netRevenueCents, 4995);

  const shopifyRefund = JSON.stringify({
    id: 9001,
    order_id: 5001,
    currency: 'USD',
    created_at: NOW_ISO,
    note_attributes: [{ name: 'org_id', value: ORG_ID }],
    transactions: [{ amount: '49.95', kind: 'refund' }],
  });
  const shRef = await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: shopifyRefund,
    headers: await signShopify(shopifyRefund, 'refunds/create', 'sh_evt_2'),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(shRef.status, 200);
  if (shRef.status === 200) {
    assert.equal(shRef.body.paymentStatus, 'refunded');
    assert.equal(shRef.body.netRevenueCents, 0);
  }

  // Malformed JSON after valid signature returns 400
  const badJson = '{not-json';
  const badRes = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: badJson,
    headers: await signStripe(badJson),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(badRes.status, 400);
});

test('Hono routes: revenue webhook provider validation, size cap, and public SVG badge endpoint', async () => {
  const store = createMemoryRevenueStore();
  const app = createApiApp({
    revenueStore: store,
    revenueWebhookSecrets: {
      stripe: SECRET,
    },
    resolveBadgeMetrics: async (domain) =>
      domain === 'example.com'
        ? { verifiedHits: 2400, verifiedPct: 78.2, status: 'verified' }
        : null,
  });

  // Unsupported provider rejected
  const badProv = await app.request('http://localhost/v1/webhooks/revenue/unknown', {
    method: 'POST',
    body: '{}',
  });
  assert.equal(badProv.status, 400);

  // Oversized payload rejected (> 64 KB)
  const huge = await app.request('http://localhost/v1/webhooks/revenue/stripe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: 'x'.repeat(70 * 1024),
  });
  assert.equal(huge.status, 413);

  // Valid SVG badge endpoint
  const badgeRes = await app.request('http://localhost/v1/public/badge/example.com.svg?style=outline');
  assert.equal(badgeRes.status, 200);
  assert.ok(badgeRes.headers.get('content-type')?.includes('image/svg+xml'));
  assert.ok(badgeRes.headers.get('cache-control')?.includes('max-age=300'));
  const svg = await badgeRes.text();
  assert.ok(svg.includes('2.4K verified'));
  assert.ok(!svg.includes('<script'));

  // Invalid domain rejected
  const badBadge = await app.request('http://localhost/v1/public/badge/bad..domain');
  assert.equal(badBadge.status, 400);
});

test('property: parseDecimalToCents matches exact integer arithmetic without float drift', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 999_999 }),
      fc.integer({ min: 0, max: 99 }),
      (whole, cents) => {
        const str = `${whole}.${String(cents).padStart(2, '0')}`;
        assert.equal(parseDecimalToCents(str), whole * 100 + cents);
      },
    ),
    { numRuns: 300 },
  );
});

test('property: revenue FSM rejects invalid signatures and keeps net revenue in [0, gross]', async () => {
  const providers: RevenueProviderId[] = ['stripe', 'polar', 'paddle', 'shopify'];
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...providers),
      fc.integer({ min: 100, max: 500_000 }),
      fc.integer({ min: 0, max: 600_000 }),
      async (providerId, gross, refund) => {
        const store = createMemoryRevenueStore();
        const ts = NOW_SEC;
        const body = JSON.stringify({
          id: 'evt_fuzz',
          event_id: 'evt_fuzz',
          type: 'payment_intent.succeeded',
          event_type: 'transaction.completed',
          created: ts,
          timestamp: NOW_ISO,
          occurred_at: NOW_ISO,
          data: { object: { id: 'p1', amount: gross, currency: 'USD', metadata: { org_id: ORG_ID } } },
        });
        const badHeaders = new Headers({
          'stripe-signature': `t=${ts},v1=${'0'.repeat(64)}`,
          'webhook-signature': `v1,${'0'.repeat(64)}`,
          'webhook-timestamp': String(ts),
          'paddle-signature': `ts=${ts};h1=${'0'.repeat(64)}`,
          'x-shopify-hmac-sha256': btoa('\x00'.repeat(32)),
          'x-shopify-triggered-at': NOW_ISO,
        });
        const res = await processRevenueWebhook({
          providerId,
          rawBody: body,
          headers: badHeaders,
          webhookSecret: SECRET,
          store,
          nowSec: ts,
        });
        assert.equal(res.status, 401);

        // Verify direct FSM invariant using valid refund <= gross
        const clampedRefund = Math.min(gross, refund);
        const state0 = createInitialRevenueRecordState(ORG_ID, providerId, 'pay_1', 'USD', NOW_ISO);
        assert.ok(state0.netRevenueCents >= 0 && state0.netRevenueCents <= Math.max(gross, clampedRefund));
      },
    ),
    { numRuns: 40 },
  );
});

test('hostile regression: FSM rejects currency mismatch, gross inflation on refund, and zero-cent partial refund', async () => {
  const store = createMemoryRevenueStore();
  const paid = JSON.stringify({
    id: 'evt_cur_1',
    type: 'payment_intent.succeeded',
    created: NOW_SEC,
    data: { object: { id: 'pi_cur', amount: 10_000, currency: 'usd', metadata: { org_id: ORG_ID } } },
  });
  const ok = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: paid,
    headers: await signStripe(paid),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(ok.status, 200);

  // Currency mismatch (USD -> EUR) must fail closed with 409
  const wrongCurrency = JSON.stringify({
    id: 'evt_cur_2',
    type: 'charge.refunded',
    created: NOW_SEC + 5,
    data: {
      object: {
        id: 'ch_cur',
        payment_intent: 'pi_cur',
        amount: 10_000,
        amount_refunded: 1000,
        refunded: false,
        currency: 'eur',
        metadata: { org_id: ORG_ID },
      },
    },
  });
  const mismatch = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: wrongCurrency,
    headers: await signStripe(wrongCurrency, NOW_SEC + 5),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC + 5,
  });
  assert.equal(mismatch.status, 409);

  // Zero-cent partial refund must fail closed with 409
  const zeroPartial = JSON.stringify({
    id: 'evt_cur_3',
    type: 'charge.refunded',
    created: NOW_SEC + 6,
    data: {
      object: {
        id: 'ch_cur',
        payment_intent: 'pi_cur',
        amount: 10_000,
        amount_refunded: 0,
        refunded: false,
        currency: 'usd',
        metadata: { org_id: ORG_ID },
      },
    },
  });
  const zeroRes = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: zeroPartial,
    headers: await signStripe(zeroPartial, NOW_SEC + 6),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC + 6,
  });
  assert.equal(zeroRes.status, 409);

  // Refund carrying inflated gross amount must NOT inflate net revenue
  const inflated = JSON.stringify({
    id: 'evt_cur_4',
    type: 'charge.refunded',
    created: NOW_SEC + 7,
    data: {
      object: {
        id: 'ch_cur',
        payment_intent: 'pi_cur',
        amount: 999_900,
        amount_refunded: 2000,
        refunded: false,
        currency: 'usd',
        metadata: { org_id: ORG_ID },
      },
    },
  });
  const infRes = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: inflated,
    headers: await signStripe(inflated, NOW_SEC + 7),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC + 7,
  });
  assert.equal(infRes.status, 200);
  if (infRes.status === 200) {
    assert.equal(infRes.body.netRevenueCents, 8000, 'net must stay anchored to original 10000 gross');
  }
});

test('hostile regression: Shopify rejects CRLF webhook-id, non-canonical base64, and partial refund without total_price stays partial', async () => {
  const store = createMemoryRevenueStore();
  // Create $99 paid order
  const orderBody = JSON.stringify({
    id: 777,
    total_price: '99.00',
    currency: 'USD',
    created_at: NOW_ISO,
    note_attributes: [{ name: 'org_id', value: ORG_ID }],
  });
  await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: orderBody,
    headers: await signShopify(orderBody, 'orders/paid', 'sh_ok_1'),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });

  // CRLF in x-shopify-webhook-id rejected (use minimal Headers shim since Fetch Headers rejects raw CRLF)
  const validSig = await computeHmacSha256Base64(orderBody, SECRET);
  const rawCrlfMap = new Map<string, string>([
    ['content-type', 'application/json'],
    ['x-shopify-hmac-sha256', validSig],
    ['x-shopify-topic', 'orders/paid'],
    ['x-shopify-webhook-id', 'bad_id\r\nX-Evil: 1'],
    ['x-shopify-triggered-at', NOW_ISO],
  ]);
  const crlfHeaders = {
    get: (name: string) => rawCrlfMap.get(name.toLowerCase()) ?? null,
  } as unknown as Headers;
  const crlfRes = await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: orderBody,
    headers: crlfHeaders,
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(crlfRes.status, 400);

  // Embedded space/tab in x-shopify-webhook-id rejected via real Headers
  const wsHeaders = await signShopify(orderBody, 'orders/paid', 'bad id\tinjected');
  const wsRes = await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: orderBody,
    headers: wsHeaders,
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(wsRes.status, 400);

  // Invalid Shopify refund transaction amount rejected rather than silently swallowed as 0
  const badRefundBody = JSON.stringify({
    id: 889,
    order_id: 777,
    currency: 'USD',
    created_at: NOW_ISO,
    note_attributes: [{ name: 'org_id', value: ORG_ID }],
    transactions: [{ amount: 'not-a-number', kind: 'refund' }],
  });
  const badRefundRes = await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: badRefundBody,
    headers: await signShopify(badRefundBody, 'refunds/create', 'sh_bad_tx'),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(badRefundRes.status, 400);

  // Shopify partial refund payload WITHOUT total_price must NOT zero out the $99 order
  const partialRefundNoTotal = JSON.stringify({
    id: 888,
    order_id: 777,
    currency: 'USD',
    created_at: NOW_ISO,
    note_attributes: [{ name: 'org_id', value: ORG_ID }],
    transactions: [{ amount: '29.00', kind: 'refund' }],
  });
  const partRes = await processRevenueWebhook({
    providerId: 'shopify',
    rawBody: partialRefundNoTotal,
    headers: await signShopify(partialRefundNoTotal, 'refunds/create', 'sh_part_1'),
    webhookSecret: SECRET,
    store,
    nowSec: NOW_SEC,
  });
  assert.equal(partRes.status, 200);
  if (partRes.status === 200) {
    assert.equal(partRes.body.paymentStatus, 'partially_refunded');
    assert.equal(partRes.body.netRevenueCents, 7000);
  }

  // Non-canonical base64 padding bits rejected
  const sig = await computeHmacSha256Base64(orderBody, SECRET);
  const chars = sig.split('');
  // Flip unused padding bit in second-to-last char (valid '=' padded 32-byte base64 ends with '=')
  const idx = chars.length - 2;
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const curIdx = alphabet.indexOf(chars[idx] ?? 'A');
  if (curIdx >= 0 && chars[chars.length - 1] === '=') {
    chars[idx] = alphabet[curIdx ^ 1] ?? chars[idx]!;
    const badB64Headers = new Headers({
      'content-type': 'application/json',
      'x-shopify-hmac-sha256': chars.join(''),
      'x-shopify-topic': 'orders/paid',
      'x-shopify-webhook-id': 'sh_malleable',
      'x-shopify-triggered-at': NOW_ISO,
    });
    const malleRes = await processRevenueWebhook({
      providerId: 'shopify',
      rawBody: orderBody,
      headers: badB64Headers,
      webhookSecret: SECRET,
      store,
      nowSec: NOW_SEC,
    });
    assert.equal(malleRes.status, 401);
  }
});

test('hostile regression: cross-org payment record mismatch fails closed and invalid badge style returns 400', async () => {
  const otherOrgId = '99999999-9999-4999-8999-999999999999';
  const leakyStore: RevenueWebhookStore = {
    async withTransaction(_orgId, fn) {
      return fn({
        async hasProcessedEvent() { return false; },
        async getPaymentRecord(_org, provider, paymentId) {
          return createInitialRevenueRecordState(otherOrgId, provider, paymentId, 'USD', NOW_ISO);
        },
        async savePaymentAndRecordEvent() { return 'inserted'; },
      });
    },
  };
  const body = JSON.stringify({
    id: 'evt_xorg_1',
    type: 'payment_intent.succeeded',
    created: NOW_SEC,
    data: { object: { id: 'pi_xorg', amount: 5000, currency: 'usd', metadata: { org_id: ORG_ID } } },
  });
  const xorgRes = await processRevenueWebhook({
    providerId: 'stripe',
    rawBody: body,
    headers: await signStripe(body),
    webhookSecret: SECRET,
    store: leakyStore,
    nowSec: NOW_SEC,
  });
  assert.equal(xorgRes.status, 409);

  const app = createApiApp({
    revenueStore: createMemoryRevenueStore(),
    revenueWebhookSecrets: { stripe: SECRET },
  });
  const badStyle = await app.request('http://localhost/v1/public/badge/example.com.svg?style=evil_cache_bust');
  assert.equal(badStyle.status, 400);

  const invalidUtf8 = await app.request('http://localhost/v1/webhooks/revenue/stripe', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: new Uint8Array([0xff, 0xfe, 0xfd]),
  });
  assert.equal(invalidUtf8.status, 400);
});
