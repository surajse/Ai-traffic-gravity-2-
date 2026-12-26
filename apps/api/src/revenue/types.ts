import { z } from 'zod';

export const RevenueProviderIdSchema = z.enum(['stripe', 'polar', 'paddle', 'shopify']);
export type RevenueProviderId = z.infer<typeof RevenueProviderIdSchema>;

export const RevenueEventTypeSchema = z.enum([
  'payment.pending',
  'payment.succeeded',
  'payment.failed',
  'payment.partially_refunded',
  'payment.refunded',
  'payment.disputed',
  'payment.canceled',
]);
export type RevenueEventType = z.infer<typeof RevenueEventTypeSchema>;

export const RevenueRecordStatusSchema = z.enum([
  'none',
  'pending',
  'succeeded',
  'failed',
  'partially_refunded',
  'refunded',
  'disputed',
  'canceled',
]);
export type RevenueRecordStatus = z.infer<typeof RevenueRecordStatusSchema>;

/**
 * Strictly normalized, zero-PII revenue event derived from provider webhooks.
 * Never holds customer emails, names, card numbers, billing addresses, or raw IPs.
 */
export const NormalizedRevenueEventSchema = z.object({
  provider: RevenueProviderIdSchema,
  externalEventId: z.string().min(1).max(256),
  externalPaymentId: z.string().min(1).max(256),
  type: RevenueEventTypeSchema,
  orgId: z.string().uuid(),
  siteId: z.string().uuid().optional(),
  visitId: z.string().min(1).max(128).optional(),
  landingPath: z.string().startsWith('/').max(2048).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  grossAmountCents: z.number().int().min(0).max(100_000_000_00),
  refundAmountCents: z.number().int().min(0).max(100_000_000_00).default(0),
  occurredAt: z
    .string()
    .min(1)
    .max(64)
    .refine((v) => Number.isFinite(Date.parse(v)), 'occurredAt must be valid ISO-8601.'),
});
export type NormalizedRevenueEvent = z.infer<typeof NormalizedRevenueEventSchema>;

export const RevenueRecordStateSchema = z.object({
  orgId: z.string().uuid(),
  provider: RevenueProviderIdSchema,
  externalPaymentId: z.string().min(1).max(256),
  status: RevenueRecordStatusSchema,
  currency: z.string().regex(/^[A-Z]{3}$/),
  grossAmountCents: z.number().int().min(0),
  refundedAmountCents: z.number().int().min(0),
  netRevenueCents: z.number().int().min(0),
  processedEventIds: z.array(z.string()),
  updatedAt: z.string(),
});
export type RevenueRecordState = z.infer<typeof RevenueRecordStateSchema>;

/**
 * Explicit allow-list state machine for customer revenue attribution records.
 * Rejects illegal transitions (e.g., refunded -> succeeded, canceled -> partially_refunded).
 */
export const ALLOWED_REVENUE_TRANSITIONS: Record<
  RevenueRecordStatus,
  Partial<Record<RevenueEventType, RevenueRecordStatus>>
> = {
  none: {
    'payment.pending': 'pending',
    'payment.succeeded': 'succeeded',
    'payment.failed': 'failed',
    'payment.canceled': 'canceled',
  },
  pending: {
    'payment.succeeded': 'succeeded',
    'payment.failed': 'failed',
    'payment.canceled': 'canceled',
  },
  succeeded: {
    'payment.partially_refunded': 'partially_refunded',
    'payment.refunded': 'refunded',
    'payment.disputed': 'disputed',
    'payment.canceled': 'canceled',
  },
  partially_refunded: {
    'payment.partially_refunded': 'partially_refunded',
    'payment.refunded': 'refunded',
    'payment.disputed': 'disputed',
  },
  failed: {
    'payment.pending': 'pending',
    'payment.succeeded': 'succeeded',
    'payment.canceled': 'canceled',
  },
  refunded: {},
  disputed: {
    // Chargeback resolution can only move to refunded if upheld
    'payment.refunded': 'refunded',
  },
  canceled: {},
};

export type RevenueTransitionResult =
  | { ok: true; applied: true; state: RevenueRecordState }
  | { ok: true; applied: false; reason: 'duplicate_event'; state: RevenueRecordState }
  | { ok: false; reason: 'illegal_transition' | 'invalid_event'; detail: string; state: RevenueRecordState };

export function createInitialRevenueRecordState(
  orgId: string,
  provider: RevenueProviderId,
  externalPaymentId: string,
  currency = 'USD',
  nowIso = new Date().toISOString(),
): RevenueRecordState {
  return {
    orgId,
    provider,
    externalPaymentId,
    status: 'none',
    currency,
    grossAmountCents: 0,
    refundedAmountCents: 0,
    netRevenueCents: 0,
    processedEventIds: [],
    updatedAt: nowIso,
  };
}

export function transitionRevenueRecord(
  current: RevenueRecordState,
  rawEvent: NormalizedRevenueEvent,
): RevenueTransitionResult {
  const parsed = NormalizedRevenueEventSchema.safeParse(rawEvent);
  if (!parsed.success) {
    return {
      ok: false,
      reason: 'invalid_event',
      detail: 'Revenue event failed schema validation.',
      state: current,
    };
  }
  const event = parsed.data;

  if (current.processedEventIds.includes(event.externalEventId)) {
    return {
      ok: true,
      applied: false,
      reason: 'duplicate_event',
      state: current,
    };
  }

  if (
    current.orgId !== event.orgId ||
    current.provider !== event.provider ||
    current.externalPaymentId !== event.externalPaymentId
  ) {
    return {
      ok: false,
      reason: 'illegal_transition',
      detail: 'Revenue event does not match the target tenant or payment record.',
      state: current,
    };
  }

  if (current.status !== 'none' && current.currency !== event.currency) {
    return {
      ok: false,
      reason: 'illegal_transition',
      detail: `Currency mismatch: expected "${current.currency}" but received "${event.currency}".`,
      state: current,
    };
  }

  let nextStatus = ALLOWED_REVENUE_TRANSITIONS[current.status]?.[event.type];
  if (!nextStatus) {
    return {
      ok: false,
      reason: 'illegal_transition',
      detail: `Cannot apply "${event.type}" while payment status is "${current.status}".`,
      state: current,
    };
  }

  const isReversal =
    event.type === 'payment.partially_refunded' ||
    event.type === 'payment.refunded' ||
    event.type === 'payment.disputed' ||
    event.type === 'payment.canceled';

  // Anchor gross revenue to the settled payment record so refund/dispute events cannot inflate gross/net totals
  const grossAmountCents =
    isReversal && current.grossAmountCents > 0
      ? current.grossAmountCents
      : Math.max(current.grossAmountCents, event.grossAmountCents);
  let refundedAmountCents = current.refundedAmountCents;

  if (event.type === 'payment.partially_refunded') {
    if (event.refundAmountCents <= 0) {
      return {
        ok: false,
        reason: 'illegal_transition',
        detail: 'Partial refund amount must be greater than zero cents.',
        state: current,
      };
    }
    refundedAmountCents = Math.min(grossAmountCents, current.refundedAmountCents + event.refundAmountCents);
    if (grossAmountCents > 0 && refundedAmountCents >= grossAmountCents) {
      nextStatus = 'refunded';
    }
  } else if (event.type === 'payment.refunded' || event.type === 'payment.disputed') {
    refundedAmountCents = grossAmountCents;
  } else if (event.type === 'payment.canceled' || event.type === 'payment.failed') {
    refundedAmountCents = current.status === 'succeeded' ? grossAmountCents : 0;
  }

  const netRevenueCents =
    nextStatus === 'succeeded' || nextStatus === 'partially_refunded'
      ? Math.max(0, grossAmountCents - refundedAmountCents)
      : 0;

  return {
    ok: true,
    applied: true,
    state: {
      orgId: current.orgId,
      provider: event.provider,
      externalPaymentId: event.externalPaymentId,
      status: nextStatus,
      currency: current.status === 'none' ? event.currency : current.currency,
      grossAmountCents,
      refundedAmountCents,
      netRevenueCents,
      processedEventIds: [...current.processedEventIds, event.externalEventId],
      updatedAt: event.occurredAt,
    },
  };
}

export interface RevenueWebhookVerificationResult {
  valid: boolean;
  reason?: string;
}

export interface RevenueWebhookProvider {
  readonly providerId: RevenueProviderId;
  verifyWebhook(input: {
    rawBody: string;
    headers: Headers;
    secret: string;
    nowSec?: number;
  }): Promise<RevenueWebhookVerificationResult>;
  parseWebhook(rawBody: string, headers: Headers): NormalizedRevenueEvent;
}

/**
 * Atomic storage contract mirroring Postgres:
 * Implementations MUST enforce UNIQUE(provider, external_event_id) inside a single
 * transaction and return 'duplicate' without mutating payment state on replay.
 */
export interface RevenueWebhookStore {
  withTransaction<T>(
    orgId: string,
    fn: (tx: {
      hasProcessedEvent(provider: RevenueProviderId, externalEventId: string): Promise<boolean>;
      getPaymentRecord(
        orgId: string,
        provider: RevenueProviderId,
        externalPaymentId: string,
      ): Promise<RevenueRecordState>;
      savePaymentAndRecordEvent(input: {
        state: RevenueRecordState;
        provider: RevenueProviderId;
        externalEventId: string;
        eventType: RevenueEventType;
        payloadHashHex: string;
        siteId?: string;
        visitId?: string;
        landingPath?: string;
      }): Promise<'inserted' | 'duplicate'>;
    }) => Promise<T>,
  ): Promise<T>;
}
