import { z } from 'zod';
import {
  PLAN_QUOTAS,
  PlanTierSchema,
  transitionSubscription,
  type BillingEvent,
  type BillingEventType,
  type PlanTier,
  type SubscriptionState,
} from '@aitrafficgravity/shared-types';
import type {
  BillingProvider,
  BillingWebhookStore,
  ParsedProviderWebhook,
  WebhookVerificationResult,
} from './types';

const MAX_WEBHOOK_AGE_SEC = 300; // ±5 minutes replay window
const TEXT_ENCODER = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(input));
  return bytesToHex(new Uint8Array(digest));
}

export async function computePolarHmacHex(
  rawBody: string,
  timestampSec: string,
  secret: string,
  webhookId = '',
): Promise<string> {
  const signedPayload = webhookId
    ? `${webhookId}.${timestampSec}.${rawBody}`
    : `${timestampSec}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    'raw',
    TEXT_ENCODER.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, TEXT_ENCODER.encode(signedPayload));
  return bytesToHex(new Uint8Array(sig));
}

const PolarWebhookPayloadSchema = z.object({
  id: z.string().min(1).max(256),
  type: z.enum([
    'subscription.created',
    'subscription.active',
    'subscription.updated',
    'subscription.canceled',
    'subscription.revoked',
    'order.paid',
  ]),
  timestamp: z
    .string()
    .min(1)
    .refine((val) => Number.isFinite(Date.parse(val)), 'timestamp must be a valid ISO-8601 date.'),
  data: z.object({
    id: z.string().min(1).max(256).optional(),
    metadata: z.object({
      org_id: z.string().uuid(),
      plan: PlanTierSchema.optional(),
      action: z.enum(['trial', 'renew', 'plan_changed', 'payment_failed', 'grace', 'reactivate']).optional(),
    }),
  }),
});

function mapPolarEventToBillingType(
  payload: z.infer<typeof PolarWebhookPayloadSchema>,
): BillingEventType {
  const action = payload.data.metadata.action;
  switch (payload.type) {
    case 'subscription.created':
      return action === 'trial' ? 'subscription.trial_started' : 'subscription.activated';
    case 'subscription.active':
      return action === 'reactivate' ? 'subscription.reactivated' : 'subscription.activated';
    case 'subscription.updated':
      if (action === 'payment_failed') return 'subscription.payment_failed';
      if (action === 'grace') return 'subscription.grace_started';
      if (action === 'reactivate') return 'subscription.reactivated';
      if (action === 'renew') return 'subscription.renewed';
      return 'subscription.plan_changed';
    case 'order.paid':
      return action === 'reactivate' ? 'subscription.reactivated' : 'subscription.renewed';
    case 'subscription.canceled':
      return 'subscription.canceled';
    case 'subscription.revoked':
      return 'subscription.revoked';
  }
}

export function createPolarBillingProvider(options: { checkoutBaseUrl?: string } = {}): BillingProvider {
  const checkoutBaseUrl = options.checkoutBaseUrl ?? 'https://polar.sh/checkout';

  return {
    providerId: 'polar',

    async verifyWebhook({ rawBody, headers, secret, nowSec }): Promise<WebhookVerificationResult> {
      const trimmedSecret = secret.trim();
      if (!trimmedSecret) {
        return { valid: false, reason: 'Webhook secret is not configured.' };
      }

      const rawSigHeader = headers.get('webhook-signature')?.trim() ?? '';
      const rawTimestamp = headers.get('webhook-timestamp')?.trim() ?? '';
      const webhookId = headers.get('webhook-id')?.trim() ?? '';

      if (!rawSigHeader || !rawTimestamp) {
        return { valid: false, reason: 'Missing webhook signature or timestamp header.' };
      }

      if (webhookId && (webhookId.length > 256 || /[\s\x00-\x1f\x7f]/.test(webhookId))) {
        return { valid: false, reason: 'Invalid webhook-id header format.' };
      }

      if (!/^\d{1,12}$/.test(rawTimestamp)) {
        return { valid: false, reason: 'Invalid webhook timestamp format.' };
      }
      const tsNum = Number(rawTimestamp);
      if (!Number.isSafeInteger(tsNum)) {
        return { valid: false, reason: 'Invalid webhook timestamp value.' };
      }
      const currentSec = nowSec ?? Math.floor(Date.now() / 1000);
      if (Math.abs(currentSec - tsNum) > MAX_WEBHOOK_AGE_SEC) {
        return { valid: false, reason: 'Webhook timestamp is outside the 5-minute replay window.' };
      }

      // Accept Standard Webhooks `v1,<hex>` tokens (space-separated for key rotation) or plain 64-char hex.
      // Reject unknown version prefixes such as `v0,<hex>` or `v2,<hex>`.
      const candidates: string[] = [];
      for (const token of rawSigHeader.split(/\s+/)) {
        const trimmed = token.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('v1,')) {
          const hex = trimmed.slice(3).toLowerCase();
          if (/^[0-9a-f]{64}$/.test(hex)) candidates.push(hex);
        } else if (/^[0-9a-f]{64}$/i.test(trimmed)) {
          candidates.push(trimmed.toLowerCase());
        }
      }

      if (candidates.length === 0) {
        return { valid: false, reason: 'No valid v1 HMAC-SHA256 hex digest found in signature header.' };
      }

      const expectedHex = await computePolarHmacHex(rawBody, rawTimestamp, trimmedSecret, webhookId);
      let matched = false;
      for (const candidate of candidates) {
        if (timingSafeEqualHex(candidate, expectedHex)) {
          matched = true;
        }
      }
      return matched
        ? { valid: true }
        : { valid: false, reason: 'Webhook HMAC signature mismatch.' };
    },

    parseWebhook(rawBody: string): ParsedProviderWebhook {
      const json: unknown = JSON.parse(rawBody);
      const payload = PolarWebhookPayloadSchema.parse(json);
      const isTermination =
        payload.type === 'subscription.canceled' || payload.type === 'subscription.revoked';
      const rawPlan = payload.data.metadata.plan;
      if (!isTermination && !rawPlan) {
        throw new Error('metadata.plan is required for non-termination subscription events.');
      }
      const plan: PlanTier = isTermination ? 'free' : rawPlan!;
      const event: BillingEvent = {
        externalEventId: payload.id,
        type: mapPolarEventToBillingType(payload),
        plan,
        occurredAt: payload.timestamp,
        gracePeriodDays: 7,
      };
      return {
        orgId: payload.data.metadata.org_id,
        event,
        externalSubscriptionId: payload.data.id,
      };
    },

    async createCheckoutUrl({ orgId, plan, returnUrl }): Promise<string> {
      const parsedReturn = new URL(returnUrl);
      const isLocalHttp =
        parsedReturn.protocol === 'http:' &&
        (parsedReturn.hostname === 'localhost' || parsedReturn.hostname === '127.0.0.1');
      if (parsedReturn.protocol !== 'https:' && !isLocalHttp) {
        throw new Error('Checkout returnUrl must use https:// (or http:// on localhost).');
      }
      const url = new URL(checkoutBaseUrl);
      if (url.protocol !== 'https:') {
        throw new Error('Checkout base URL must use https://.');
      }
      url.searchParams.set('plan', plan);
      url.searchParams.set('org_id', orgId);
      url.searchParams.set('return_url', parsedReturn.href);
      return url.href;
    },
  };
}

export function createInitialSubscriptionState(orgId: string, nowIso = new Date().toISOString()): SubscriptionState {
  return {
    orgId,
    plan: 'free',
    status: 'none',
    monthlyEventQuota: PLAN_QUOTAS.free.monthlyEventQuota,
    probeCreditsRemaining: 0,
    gracePeriodUntil: null,
    processedEventIds: [],
    updatedAt: nowIso,
  };
}

export type PolarWebhookOutcome =
  | { status: 200; body: { ok: true; applied: boolean; reason?: string; plan: PlanTier; subscriptionStatus: string } }
  | { status: 400 | 401 | 409 | 500; body: { error: string; code: string } };

/**
 * End-to-end transactional Polar.sh webhook processor:
 * raw-body HMAC verification -> replay window -> Zod parse -> UNIQUE(external_event_id) lock -> FSM transition.
 */
export async function processPolarWebhook(input: {
  rawBody: string;
  headers: Headers;
  webhookSecret: string;
  store: BillingWebhookStore;
  provider?: BillingProvider;
  nowSec?: number;
}): Promise<PolarWebhookOutcome> {
  if (!input.webhookSecret.trim()) {
    return {
      status: 500,
      body: { error: 'POLAR_WEBHOOK_SECRET is not configured.', code: 'server_misconfigured' },
    };
  }

  const provider = input.provider ?? createPolarBillingProvider();
  const verification = await provider.verifyWebhook({
    rawBody: input.rawBody,
    headers: input.headers,
    secret: input.webhookSecret,
    nowSec: input.nowSec,
  });

  if (!verification.valid) {
    return {
      status: 401,
      body: { error: verification.reason ?? 'Invalid webhook signature.', code: 'invalid_signature' },
    };
  }

  let parsed: ParsedProviderWebhook;
  try {
    parsed = provider.parseWebhook(input.rawBody);
  } catch {
    return {
      status: 400,
      body: { error: 'Webhook payload failed schema validation.', code: 'invalid_payload' },
    };
  }

  const payloadHashHex = await sha256Hex(input.rawBody);

  return input.store.withTransaction(parsed.orgId, async (tx) => {
    const alreadySeen = await tx.hasProcessedEvent(parsed.event.externalEventId);
    const current = await tx.getSubscription(parsed.orgId);

    if (alreadySeen) {
      return {
        status: 200,
        body: {
          ok: true,
          applied: false,
          reason: 'duplicate_event',
          plan: current.plan,
          subscriptionStatus: current.status,
        },
      };
    }

    const transitioned = transitionSubscription(current, parsed.event);
    if (!transitioned.ok) {
      return {
        status: 409,
        body: { error: transitioned.detail, code: transitioned.reason },
      };
    }

    if (!transitioned.applied) {
      return {
        status: 200,
        body: {
          ok: true,
          applied: false,
          reason: transitioned.reason,
          plan: transitioned.state.plan,
          subscriptionStatus: transitioned.state.status,
        },
      };
    }

    const writeResult = await tx.saveSubscriptionAndRecordEvent({
      state: transitioned.state,
      provider: provider.providerId,
      externalEventId: parsed.event.externalEventId,
      eventType: parsed.event.type,
      payloadHashHex,
      externalSubscriptionId: parsed.externalSubscriptionId,
    });

    if (writeResult === 'duplicate') {
      return {
        status: 200,
        body: {
          ok: true,
          applied: false,
          reason: 'duplicate_event',
          plan: current.plan,
          subscriptionStatus: current.status,
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        applied: true,
        plan: transitioned.state.plan,
        subscriptionStatus: transitioned.state.status,
      },
    };
  });
}
