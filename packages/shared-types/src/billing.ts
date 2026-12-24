import { z } from 'zod';

export const PlanTierSchema = z.enum(['free', 'pro', 'growth', 'agency', 'enterprise']);
export type PlanTier = z.infer<typeof PlanTierSchema>;

export const SubscriptionStatusSchema = z.enum([
  'none',
  'trialing',
  'active',
  'past_due',
  'grace_period',
  'canceled',
  'revoked',
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export interface PlanQuotaConfig {
  maxSites: number;
  monthlyEventQuota: number;
  retentionDays: number;
  monthlyProbeCredits: number;
  whiteLabelAllowed: boolean;
}

export const PLAN_QUOTAS: Record<PlanTier, PlanQuotaConfig> = {
  free: {
    maxSites: 1,
    monthlyEventQuota: 50_000,
    retentionDays: 30,
    monthlyProbeCredits: 0,
    whiteLabelAllowed: false,
  },
  pro: {
    maxSites: 3,
    monthlyEventQuota: 500_000,
    retentionDays: 365,
    monthlyProbeCredits: 300,
    whiteLabelAllowed: false,
  },
  growth: {
    maxSites: 10,
    monthlyEventQuota: 3_000_000,
    retentionDays: 730,
    monthlyProbeCredits: 1_500,
    whiteLabelAllowed: false,
  },
  agency: {
    maxSites: 25,
    monthlyEventQuota: 10_000_000,
    retentionDays: 730,
    monthlyProbeCredits: 4_000,
    whiteLabelAllowed: true,
  },
  enterprise: {
    maxSites: 1_000,
    monthlyEventQuota: 100_000_000,
    retentionDays: 1_825,
    monthlyProbeCredits: 25_000,
    whiteLabelAllowed: true,
  },
};

export const BillingEventTypeSchema = z.enum([
  'subscription.trial_started',
  'subscription.activated',
  'subscription.renewed',
  'subscription.plan_changed',
  'subscription.payment_failed',
  'subscription.grace_started',
  'subscription.canceled',
  'subscription.revoked',
  'subscription.reactivated',
]);
export type BillingEventType = z.infer<typeof BillingEventTypeSchema>;

export const BillingEventSchema = z.object({
  externalEventId: z.string().min(1).max(256),
  type: BillingEventTypeSchema,
  plan: PlanTierSchema,
  occurredAt: z.string().min(1),
  gracePeriodDays: z.number().int().min(1).max(30).default(7),
});
export type BillingEvent = z.infer<typeof BillingEventSchema>;

export const SubscriptionStateSchema = z.object({
  orgId: z.string().min(1),
  plan: PlanTierSchema,
  status: SubscriptionStatusSchema,
  monthlyEventQuota: z.number().int().positive(),
  probeCreditsRemaining: z.number().int().nonnegative(),
  gracePeriodUntil: z.string().nullable(),
  processedEventIds: z.array(z.string()),
  updatedAt: z.string(),
});
export type SubscriptionState = z.infer<typeof SubscriptionStateSchema>;

/**
 * Explicit allow-list state transition graph.
 * Illegal transitions (e.g., revoked -> renewed, canceled -> active via renewal)
 * are rejected structurally before mutating Neon Postgres.
 */
export const ALLOWED_BILLING_TRANSITIONS: Record<
  SubscriptionStatus,
  Partial<Record<BillingEventType, SubscriptionStatus>>
> = {
  none: {
    'subscription.trial_started': 'trialing',
    'subscription.activated': 'active',
  },
  trialing: {
    'subscription.activated': 'active',
    'subscription.plan_changed': 'trialing',
    'subscription.canceled': 'canceled',
    'subscription.revoked': 'revoked',
  },
  active: {
    'subscription.renewed': 'active',
    'subscription.plan_changed': 'active',
    'subscription.payment_failed': 'past_due',
    'subscription.grace_started': 'grace_period',
    'subscription.canceled': 'canceled',
    'subscription.revoked': 'revoked',
  },
  past_due: {
    'subscription.renewed': 'active',
    'subscription.activated': 'active',
    'subscription.grace_started': 'grace_period',
    'subscription.canceled': 'canceled',
    'subscription.revoked': 'revoked',
  },
  grace_period: {
    'subscription.renewed': 'active',
    'subscription.activated': 'active',
    'subscription.canceled': 'canceled',
    'subscription.revoked': 'revoked',
  },
  canceled: {
    // Canceled subscriptions CANNOT renew without an explicit reactivation/new activation
    'subscription.reactivated': 'active',
    'subscription.activated': 'active',
    'subscription.revoked': 'revoked',
  },
  revoked: {
    // Terminal for chargebacks/fraud: requires fresh manual checkout (activated)
    'subscription.activated': 'active',
  },
};

export type TransitionResult =
  | { ok: true; applied: true; state: SubscriptionState }
  | { ok: true; applied: false; reason: 'duplicate_event'; state: SubscriptionState }
  | { ok: false; reason: 'illegal_transition' | 'invalid_event'; detail: string; state: SubscriptionState };

export function transitionSubscription(
  current: SubscriptionState,
  rawEvent: BillingEvent,
): TransitionResult {
  const parsed = BillingEventSchema.safeParse(rawEvent);
  if (!parsed.success) {
    return {
      ok: false,
      reason: 'invalid_event',
      detail: parsed.error.message,
      state: current,
    };
  }
  const event = parsed.data;

  // Hard idempotency lock mirroring Postgres UNIQUE(external_event_id)
  if (current.processedEventIds.includes(event.externalEventId)) {
    return {
      ok: true,
      applied: false,
      reason: 'duplicate_event',
      state: current,
    };
  }

  const nextStatus = ALLOWED_BILLING_TRANSITIONS[current.status]?.[event.type];
  if (!nextStatus) {
    return {
      ok: false,
      reason: 'illegal_transition',
      detail: `Cannot apply "${event.type}" while subscription status is "${current.status}".`,
      state: current,
    };
  }

  const effectivePlan: PlanTier =
    nextStatus === 'canceled' || nextStatus === 'revoked' ? 'free' : event.plan;
  const quota = PLAN_QUOTAS[effectivePlan];

  let gracePeriodUntil: string | null = null;
  if (nextStatus === 'grace_period') {
    const baseMs = Date.parse(event.occurredAt);
    const ms = Number.isNaN(baseMs) ? Date.now() : baseMs;
    gracePeriodUntil = new Date(ms + event.gracePeriodDays * 86_400_000).toISOString();
  }

  const nextCredits =
    event.type === 'subscription.renewed' ||
    event.type === 'subscription.activated' ||
    event.type === 'subscription.reactivated' ||
    event.type === 'subscription.plan_changed'
      ? quota.monthlyProbeCredits
      : nextStatus === 'canceled' || nextStatus === 'revoked'
        ? 0
        : current.probeCreditsRemaining;

  const nextState: SubscriptionState = {
    orgId: current.orgId,
    plan: effectivePlan,
    status: nextStatus,
    monthlyEventQuota: quota.monthlyEventQuota,
    probeCreditsRemaining: nextCredits,
    gracePeriodUntil,
    processedEventIds: [...current.processedEventIds, event.externalEventId],
    updatedAt: event.occurredAt,
  };

  return {
    ok: true,
    applied: true,
    state: nextState,
  };
}
