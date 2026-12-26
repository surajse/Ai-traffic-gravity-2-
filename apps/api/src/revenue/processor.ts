import { sha256Hex } from './crypto';
import { createRevenueWebhookProviders } from './providers';
import {
  transitionRevenueRecord,
  type NormalizedRevenueEvent,
  type RevenueProviderId,
  type RevenueWebhookProvider,
  type RevenueWebhookStore,
} from './types';

export type RevenueWebhookOutcome =
  | {
      status: 200;
      body: {
        ok: true;
        applied: boolean;
        reason?: string;
        provider: RevenueProviderId;
        paymentStatus: string;
        currency: string;
        netRevenueCents: number;
      };
    }
  | { status: 400 | 401 | 409 | 500; body: { error: string; code: string } };

/**
 * End-to-end transactional revenue webhook processor:
 * secret check -> HMAC-SHA256 + replay window -> zero-PII Zod parse
 * -> UNIQUE(provider, external_event_id) idempotency lock -> FSM transition.
 */
export async function processRevenueWebhook(input: {
  providerId: RevenueProviderId;
  rawBody: string;
  headers: Headers;
  webhookSecret: string;
  store: RevenueWebhookStore;
  provider?: RevenueWebhookProvider;
  nowSec?: number;
}): Promise<RevenueWebhookOutcome> {
  if (!input.webhookSecret.trim()) {
    return {
      status: 500,
      body: { error: 'Revenue webhook secret is not configured.', code: 'server_misconfigured' },
    };
  }

  const provider = input.provider ?? createRevenueWebhookProviders()[input.providerId];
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

  let event: NormalizedRevenueEvent;
  try {
    event = provider.parseWebhook(input.rawBody, input.headers);
  } catch {
    return {
      status: 400,
      body: { error: 'Webhook payload failed schema validation.', code: 'invalid_payload' },
    };
  }

  const payloadHashHex = await sha256Hex(input.rawBody);

  return input.store.withTransaction(event.orgId, async (tx) => {
    const alreadySeen = await tx.hasProcessedEvent(event.provider, event.externalEventId);
    const current = await tx.getPaymentRecord(event.orgId, event.provider, event.externalPaymentId);

    if (alreadySeen) {
      return {
        status: 200,
        body: {
          ok: true,
          applied: false,
          reason: 'duplicate_event',
          provider: event.provider,
          paymentStatus: current.status,
          currency: current.currency,
          netRevenueCents: current.netRevenueCents,
        },
      };
    }

    const transitioned = transitionRevenueRecord(current, event);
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
          provider: event.provider,
          paymentStatus: transitioned.state.status,
          currency: transitioned.state.currency,
          netRevenueCents: transitioned.state.netRevenueCents,
        },
      };
    }

    const writeResult = await tx.savePaymentAndRecordEvent({
      state: transitioned.state,
      provider: event.provider,
      externalEventId: event.externalEventId,
      eventType: event.type,
      payloadHashHex,
      siteId: event.siteId,
      visitId: event.visitId,
      landingPath: event.landingPath,
    });

    if (writeResult === 'duplicate') {
      return {
        status: 200,
        body: {
          ok: true,
          applied: false,
          reason: 'duplicate_event',
          provider: event.provider,
          paymentStatus: current.status,
          currency: current.currency,
          netRevenueCents: current.netRevenueCents,
        },
      };
    }

    return {
      status: 200,
      body: {
        ok: true,
        applied: true,
        provider: event.provider,
        paymentStatus: transitioned.state.status,
        currency: transitioned.state.currency,
        netRevenueCents: transitioned.state.netRevenueCents,
      },
    };
  });
}
