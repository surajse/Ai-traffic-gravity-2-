import { z } from 'zod';
import {
  base64ToBytes,
  computeHmacSha256Bytes,
  hexToBytes,
  parseDecimalToCents,
  sanitizeLandingPath,
  timingSafeEqualBytes,
  verifyIsoTimestampWindow,
  verifyUnixTimestampWindow,
} from './crypto';
import type {
  NormalizedRevenueEvent,
  RevenueEventType,
  RevenueProviderId,
  RevenueWebhookProvider,
} from './types';

const SafeCurrencySchema = z
  .string()
  .trim()
  .min(3)
  .max(3)
  .transform((v) => v.toUpperCase())
  .refine((v) => /^[A-Z]{3}$/.test(v), 'Currency must be ISO-4217 3-letter code.');

const AttributionMetadataSchema = z.object({
  org_id: z.string().uuid(),
  site_id: z.string().uuid().optional(),
  visit_id: z.string().min(1).max(128).optional(),
  landing_path: z.string().max(2048).optional(),
});

function parseKeyValueSignatureHeader(
  header: string,
  pairSeparator: ',' | ';',
): Array<{ key: string; value: string }> {
  const out: Array<{ key: string; value: string }> = [];
  for (const part of header.split(pairSeparator)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0 || eq === trimmed.length - 1) continue;
    const key = trimmed.slice(0, eq).trim().toLowerCase();
    const value = trimmed.slice(eq + 1).trim();
    out.push({ key, value });
  }
  return out;
}

function checkMultipleHexCandidates(candidates: Uint8Array[], expected: Uint8Array): boolean {
  let matched = false;
  for (const candidate of candidates) {
    if (timingSafeEqualBytes(candidate, expected)) {
      matched = true;
    }
  }
  return matched;
}

function parseNonEmptySecret(secret: string): string | null {
  const trimmed = secret.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// ---------------------------------------------------------------------------
// 1. Stripe Revenue Webhook Adapter (`stripe-signature: t=...,v1=...`)
// ---------------------------------------------------------------------------
const StripeEventSchema = z.object({
  id: z.string().min(1).max(256),
  type: z.enum([
    'payment_intent.created',
    'payment_intent.succeeded',
    'payment_intent.payment_failed',
    'payment_intent.canceled',
    'checkout.session.completed',
    'charge.refunded',
    'charge.dispute.created',
  ]),
  created: z.number().int().positive(),
  data: z.object({
    object: z.object({
      id: z.string().min(1).max(256),
      payment_intent: z.string().min(1).max(256).optional(),
      charge: z.string().min(1).max(256).optional(),
      amount: z.number().int().min(0).max(100_000_000_00).optional(),
      amount_total: z.number().int().min(0).max(100_000_000_00).optional(),
      amount_refunded: z.number().int().min(0).max(100_000_000_00).optional(),
      refunded: z.boolean().optional(),
      currency: SafeCurrencySchema,
      metadata: AttributionMetadataSchema,
    }),
  }),
});

export function createStripeRevenueProvider(): RevenueWebhookProvider {
  return {
    providerId: 'stripe',

    async verifyWebhook({ rawBody, headers, secret, nowSec }) {
      const trimmedSecret = parseNonEmptySecret(secret);
      if (!trimmedSecret) return { valid: false, reason: 'Webhook secret is not configured.' };
      const header = headers.get('stripe-signature')?.trim() ?? '';
      if (!header) return { valid: false, reason: 'Missing stripe-signature header.' };

      const pairs = parseKeyValueSignatureHeader(header, ',');
      const timestamps = pairs.filter((p) => p.key === 't').map((p) => p.value);
      const rawV1 = pairs.filter((p) => p.key === 'v1').map((p) => p.value);
      if (timestamps.length !== 1 || !timestamps[0] || rawV1.length === 0) {
        return { valid: false, reason: 'Malformed stripe-signature header.' };
      }

      const tsCheck = verifyUnixTimestampWindow(timestamps[0], nowSec);
      if (!tsCheck.ok) return { valid: false, reason: tsCheck.reason };

      const candidates: Uint8Array[] = [];
      for (const hex of rawV1) {
        if (/^[0-9a-f]{64}$/i.test(hex)) {
          const bytes = hexToBytes(hex);
          if (bytes) candidates.push(bytes);
        }
      }
      if (candidates.length === 0) {
        return { valid: false, reason: 'No valid v1 HMAC-SHA256 digest found.' };
      }

      const expected = await computeHmacSha256Bytes(`${timestamps[0]}.${rawBody}`, trimmedSecret);
      return checkMultipleHexCandidates(candidates, expected)
        ? { valid: true }
        : { valid: false, reason: 'Stripe webhook HMAC signature mismatch.' };
    },

    parseWebhook(rawBody): NormalizedRevenueEvent {
      const payload = StripeEventSchema.parse(JSON.parse(rawBody));
      const obj = payload.data.object;
      const grossAmountCents = obj.amount_total ?? obj.amount ?? 0;
      const amountRefunded = obj.amount_refunded ?? 0;

      let type: RevenueEventType;
      let refundAmountCents = 0;
      switch (payload.type) {
        case 'payment_intent.created':
          type = 'payment.pending';
          break;
        case 'payment_intent.succeeded':
        case 'checkout.session.completed':
          type = 'payment.succeeded';
          break;
        case 'payment_intent.payment_failed':
          type = 'payment.failed';
          break;
        case 'payment_intent.canceled':
          type = 'payment.canceled';
          break;
        case 'charge.dispute.created':
          type = 'payment.disputed';
          refundAmountCents = grossAmountCents;
          break;
        case 'charge.refunded':
          if (obj.refunded || amountRefunded >= grossAmountCents) {
            type = 'payment.refunded';
            refundAmountCents = grossAmountCents;
          } else {
            type = 'payment.partially_refunded';
            refundAmountCents = amountRefunded;
          }
          break;
      }

      return {
        provider: 'stripe',
        externalEventId: payload.id,
        externalPaymentId: obj.payment_intent ?? obj.charge ?? obj.id,
        type,
        orgId: obj.metadata.org_id,
        siteId: obj.metadata.site_id,
        visitId: obj.metadata.visit_id,
        landingPath: sanitizeLandingPath(obj.metadata.landing_path),
        currency: obj.currency,
        grossAmountCents,
        refundAmountCents,
        occurredAt: new Date(payload.created * 1000).toISOString(),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Polar.sh Revenue Webhook Adapter (Standard Webhooks `v1,<hex|base64>`)
// ---------------------------------------------------------------------------
const PolarRevenueEventSchema = z.object({
  id: z.string().min(1).max(256),
  type: z.enum([
    'order.created',
    'order.paid',
    'order.refunded',
    'subscription.canceled',
    'subscription.revoked',
  ]),
  timestamp: z
    .string()
    .min(1)
    .max(64)
    .refine((v) => Number.isFinite(Date.parse(v)), 'timestamp must be valid ISO-8601.'),
  data: z.object({
    id: z.string().min(1).max(256),
    amount: z.number().int().min(0).max(100_000_000_00).optional(),
    total_amount: z.number().int().min(0).max(100_000_000_00).optional(),
    refunded_amount: z.number().int().min(0).max(100_000_000_00).optional(),
    currency: SafeCurrencySchema.default('USD'),
    metadata: AttributionMetadataSchema,
  }),
});

export function createPolarRevenueProvider(): RevenueWebhookProvider {
  return {
    providerId: 'polar',

    async verifyWebhook({ rawBody, headers, secret, nowSec }) {
      const trimmedSecret = parseNonEmptySecret(secret);
      if (!trimmedSecret) return { valid: false, reason: 'Webhook secret is not configured.' };
      const rawSig = headers.get('webhook-signature')?.trim() ?? '';
      const rawTs = headers.get('webhook-timestamp')?.trim() ?? '';
      const webhookId = headers.get('webhook-id')?.trim() ?? '';
      if (!rawSig || !rawTs) {
        return { valid: false, reason: 'Missing webhook-signature or webhook-timestamp header.' };
      }
      if (webhookId && (webhookId.length > 256 || /[\s\x00-\x1f\x7f]/.test(webhookId))) {
        return { valid: false, reason: 'Invalid webhook-id header format.' };
      }
      const tsCheck = verifyUnixTimestampWindow(rawTs, nowSec);
      if (!tsCheck.ok) return { valid: false, reason: tsCheck.reason };

      const candidates: Uint8Array[] = [];
      for (const token of rawSig.split(/\s+/)) {
        if (!token.startsWith('v1,')) continue;
        const value = token.slice(3);
        if (/^[0-9a-f]{64}$/i.test(value)) {
          const bytes = hexToBytes(value);
          if (bytes) candidates.push(bytes);
        } else {
          const bytes = base64ToBytes(value);
          if (bytes && bytes.byteLength === 32) candidates.push(bytes);
        }
      }
      if (candidates.length === 0) {
        return { valid: false, reason: 'No valid v1 HMAC-SHA256 digest found.' };
      }

      const signedPayload = webhookId ? `${webhookId}.${rawTs}.${rawBody}` : `${rawTs}.${rawBody}`;
      const expected = await computeHmacSha256Bytes(signedPayload, trimmedSecret);
      return checkMultipleHexCandidates(candidates, expected)
        ? { valid: true }
        : { valid: false, reason: 'Polar webhook HMAC signature mismatch.' };
    },

    parseWebhook(rawBody): NormalizedRevenueEvent {
      const payload = PolarRevenueEventSchema.parse(JSON.parse(rawBody));
      const grossAmountCents = payload.data.total_amount ?? payload.data.amount ?? 0;
      const refundedAmount = payload.data.refunded_amount ?? 0;

      let type: RevenueEventType;
      let refundAmountCents = 0;
      switch (payload.type) {
        case 'order.created':
          type = 'payment.pending';
          break;
        case 'order.paid':
          type = 'payment.succeeded';
          break;
        case 'order.refunded':
          if (refundedAmount > 0 && refundedAmount < grossAmountCents) {
            type = 'payment.partially_refunded';
            refundAmountCents = refundedAmount;
          } else {
            type = 'payment.refunded';
            refundAmountCents = grossAmountCents;
          }
          break;
        case 'subscription.canceled':
          type = 'payment.canceled';
          break;
        case 'subscription.revoked':
          type = 'payment.disputed';
          refundAmountCents = grossAmountCents;
          break;
      }

      return {
        provider: 'polar',
        externalEventId: payload.id,
        externalPaymentId: payload.data.id,
        type,
        orgId: payload.data.metadata.org_id,
        siteId: payload.data.metadata.site_id,
        visitId: payload.data.metadata.visit_id,
        landingPath: sanitizeLandingPath(payload.data.metadata.landing_path),
        currency: payload.data.currency,
        grossAmountCents,
        refundAmountCents,
        occurredAt: payload.timestamp,
      };
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Paddle Revenue Webhook Adapter (`paddle-signature: ts=...;h1=...`)
// ---------------------------------------------------------------------------
const PaddleEventSchema = z.object({
  event_id: z.string().min(1).max(256),
  event_type: z.enum([
    'transaction.created',
    'transaction.paid',
    'transaction.completed',
    'transaction.payment_failed',
    'transaction.canceled',
    'adjustment.created',
  ]),
  occurred_at: z
    .string()
    .min(1)
    .max(64)
    .refine((v) => Number.isFinite(Date.parse(v)), 'occurred_at must be valid ISO-8601.'),
  data: z.object({
    id: z.string().min(1).max(256),
    transaction_id: z.string().min(1).max(256).optional(),
    action: z.enum(['refund', 'chargeback', 'credit']).optional(),
    currency_code: SafeCurrencySchema.default('USD'),
    details: z
      .object({
        totals: z.object({
          total: z.string().min(1).max(32),
        }),
      })
      .optional(),
    totals: z
      .object({
        total: z.string().min(1).max(32),
      })
      .optional(),
    custom_data: AttributionMetadataSchema,
  }),
});

function parsePaddleCents(raw: string): number {
  const trimmed = raw.trim();
  if (/^\d{1,12}$/.test(trimmed)) {
    const val = Number(trimmed);
    if (Number.isSafeInteger(val) && val >= 0 && val <= 100_000_000_00) return val;
  }
  const dec = parseDecimalToCents(trimmed);
  if (dec !== null) return dec;
  throw new Error('Invalid Paddle monetary total.');
}

export function createPaddleRevenueProvider(): RevenueWebhookProvider {
  return {
    providerId: 'paddle',

    async verifyWebhook({ rawBody, headers, secret, nowSec }) {
      const trimmedSecret = parseNonEmptySecret(secret);
      if (!trimmedSecret) return { valid: false, reason: 'Webhook secret is not configured.' };
      const header = headers.get('paddle-signature')?.trim() ?? '';
      if (!header) return { valid: false, reason: 'Missing paddle-signature header.' };

      const pairs = parseKeyValueSignatureHeader(header, ';');
      const timestamps = pairs.filter((p) => p.key === 'ts').map((p) => p.value);
      const rawH1 = pairs.filter((p) => p.key === 'h1').map((p) => p.value);
      if (timestamps.length !== 1 || !timestamps[0] || rawH1.length === 0) {
        return { valid: false, reason: 'Malformed paddle-signature header.' };
      }

      const tsCheck = verifyUnixTimestampWindow(timestamps[0], nowSec);
      if (!tsCheck.ok) return { valid: false, reason: tsCheck.reason };

      const candidates: Uint8Array[] = [];
      for (const hex of rawH1) {
        if (/^[0-9a-f]{64}$/i.test(hex)) {
          const bytes = hexToBytes(hex);
          if (bytes) candidates.push(bytes);
        }
      }
      if (candidates.length === 0) {
        return { valid: false, reason: 'No valid h1 HMAC-SHA256 digest found.' };
      }

      const expected = await computeHmacSha256Bytes(`${timestamps[0]}:${rawBody}`, trimmedSecret);
      return checkMultipleHexCandidates(candidates, expected)
        ? { valid: true }
        : { valid: false, reason: 'Paddle webhook HMAC signature mismatch.' };
    },

    parseWebhook(rawBody): NormalizedRevenueEvent {
      const payload = PaddleEventSchema.parse(JSON.parse(rawBody));
      const totalStr = payload.data.details?.totals.total ?? payload.data.totals?.total ?? '0';
      const amountCents = parsePaddleCents(totalStr);

      let type: RevenueEventType;
      let refundAmountCents = 0;
      switch (payload.event_type) {
        case 'transaction.created':
          type = 'payment.pending';
          break;
        case 'transaction.paid':
        case 'transaction.completed':
          type = 'payment.succeeded';
          break;
        case 'transaction.payment_failed':
          type = 'payment.failed';
          break;
        case 'transaction.canceled':
          type = 'payment.canceled';
          break;
        case 'adjustment.created':
          if (payload.data.action === 'chargeback') {
            type = 'payment.disputed';
            refundAmountCents = amountCents;
          } else if (payload.data.action === 'credit') {
            type = 'payment.partially_refunded';
            refundAmountCents = amountCents;
          } else {
            type = 'payment.refunded';
            refundAmountCents = amountCents;
          }
          break;
      }

      return {
        provider: 'paddle',
        externalEventId: payload.event_id,
        externalPaymentId: payload.data.transaction_id ?? payload.data.id,
        type,
        orgId: payload.data.custom_data.org_id,
        siteId: payload.data.custom_data.site_id,
        visitId: payload.data.custom_data.visit_id,
        landingPath: sanitizeLandingPath(payload.data.custom_data.landing_path),
        currency: payload.data.currency_code,
        grossAmountCents: amountCents,
        refundAmountCents,
        occurredAt: payload.occurred_at,
      };
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Shopify Revenue Webhook Adapter (`x-shopify-hmac-sha256` base64)
// ---------------------------------------------------------------------------
const ShopifyTopicSchema = z.enum([
  'orders/create',
  'orders/paid',
  'orders/cancelled',
  'refunds/create',
  'disputes/create',
]);

const ShopifyNoteAttrSchema = z.object({
  name: z.string().min(1).max(64),
  value: z.string().max(2048),
});

const ShopifyPayloadSchema = z.object({
  id: z.union([z.string().min(1).max(128), z.number().int().positive()]).transform(String),
  order_id: z
    .union([z.string().min(1).max(128), z.number().int().positive()])
    .transform(String)
    .optional(),
  total_price: z.string().min(1).max(32).optional(),
  currency: SafeCurrencySchema.default('USD'),
  created_at: z
    .string()
    .min(1)
    .max(64)
    .refine((v) => Number.isFinite(Date.parse(v)), 'created_at must be valid ISO-8601.'),
  note_attributes: z.array(ShopifyNoteAttrSchema).max(64).optional(),
  transactions: z
    .array(
      z.object({
        amount: z.string().min(1).max(32),
        kind: z.string().max(32).optional(),
      }),
    )
    .max(32)
    .optional(),
});

export function createShopifyRevenueProvider(): RevenueWebhookProvider {
  return {
    providerId: 'shopify',

    async verifyWebhook({ rawBody, headers, secret, nowSec }) {
      const trimmedSecret = parseNonEmptySecret(secret);
      if (!trimmedSecret) return { valid: false, reason: 'Webhook secret is not configured.' };
      const rawHmac = headers.get('x-shopify-hmac-sha256')?.trim() ?? '';
      const triggeredAt = headers.get('x-shopify-triggered-at')?.trim() ?? '';
      if (!rawHmac || !triggeredAt) {
        return { valid: false, reason: 'Missing x-shopify-hmac-sha256 or x-shopify-triggered-at header.' };
      }
      const tsCheck = verifyIsoTimestampWindow(triggeredAt, nowSec);
      if (!tsCheck.ok) return { valid: false, reason: tsCheck.reason };

      const candidate = base64ToBytes(rawHmac);
      if (!candidate || candidate.byteLength !== 32) {
        return { valid: false, reason: 'Invalid x-shopify-hmac-sha256 base64 digest.' };
      }
      const expected = await computeHmacSha256Bytes(rawBody, trimmedSecret);
      return timingSafeEqualBytes(candidate, expected)
        ? { valid: true }
        : { valid: false, reason: 'Shopify webhook HMAC signature mismatch.' };
    },

    parseWebhook(rawBody, headers): NormalizedRevenueEvent {
      const topic = ShopifyTopicSchema.parse(headers.get('x-shopify-topic')?.trim() ?? '');
      const rawWebhookId = headers.get('x-shopify-webhook-id');
      if (rawWebhookId !== null) {
        const trimmedWebhookId = rawWebhookId.trim();
        if (trimmedWebhookId.length > 256 || /[\s\x00-\x1f\x7f]/.test(rawWebhookId)) {
          throw new Error('Invalid x-shopify-webhook-id header.');
        }
      }
      const webhookId = rawWebhookId?.trim();
      const payload = ShopifyPayloadSchema.parse(JSON.parse(rawBody));

      const attrs = new Map<string, string>();
      for (const attr of payload.note_attributes ?? []) {
        attrs.set(attr.name.toLowerCase(), attr.value);
      }
      const meta = AttributionMetadataSchema.parse({
        org_id: attrs.get('org_id'),
        site_id: attrs.get('site_id'),
        visit_id: attrs.get('visit_id'),
        landing_path: attrs.get('landing_path'),
      });

      const grossAmountCents = payload.total_price ? parseDecimalToCents(payload.total_price) : 0;
      if (grossAmountCents === null) {
        throw new Error('Invalid Shopify total_price.');
      }

      let type: RevenueEventType;
      let refundAmountCents = 0;
      switch (topic) {
        case 'orders/create':
          type = 'payment.pending';
          break;
        case 'orders/paid':
          type = 'payment.succeeded';
          break;
        case 'orders/cancelled':
          type = 'payment.canceled';
          break;
        case 'disputes/create':
          type = 'payment.disputed';
          refundAmountCents = grossAmountCents;
          break;
        case 'refunds/create': {
          let sumRefund = 0;
          for (const tx of payload.transactions ?? []) {
            const c = parseDecimalToCents(tx.amount);
            if (c === null) {
              throw new Error('Invalid Shopify refund transaction amount.');
            }
            sumRefund += c;
          }
          if (sumRefund === 0 && grossAmountCents === 0) {
            throw new Error('Shopify refund payload missing positive refund amount.');
          }
          if (sumRefund > 0 && (grossAmountCents === 0 || sumRefund < grossAmountCents)) {
            type = 'payment.partially_refunded';
            refundAmountCents = sumRefund;
          } else {
            type = 'payment.refunded';
            refundAmountCents = sumRefund > 0 ? sumRefund : grossAmountCents;
          }
          break;
        }
      }

      return {
        provider: 'shopify',
        externalEventId: webhookId && webhookId.length <= 256 ? webhookId : `shopify:${topic}:${payload.id}`,
        externalPaymentId: payload.order_id ?? payload.id,
        type,
        orgId: meta.org_id,
        siteId: meta.site_id,
        visitId: meta.visit_id,
        landingPath: sanitizeLandingPath(meta.landing_path),
        currency: payload.currency,
        grossAmountCents,
        refundAmountCents,
        occurredAt: payload.created_at,
      };
    },
  };
}

export function createRevenueWebhookProviders(): Record<RevenueProviderId, RevenueWebhookProvider> {
  return {
    stripe: createStripeRevenueProvider(),
    polar: createPolarRevenueProvider(),
    paddle: createPaddleRevenueProvider(),
    shopify: createShopifyRevenueProvider(),
  };
}
