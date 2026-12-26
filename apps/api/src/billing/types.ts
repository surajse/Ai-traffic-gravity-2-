import {
  PLAN_QUOTAS,
  type BillingEvent,
  type PlanTier,
  type SubscriptionState,
} from '@aitrafficgravity/shared-types';

export interface PlanCatalogEntry {
  tier: PlanTier;
  label: string;
  monthlyUsd: number;
  priceDisplay: string;
  maxSites: number;
  monthlyEventQuota: number;
  retentionDays: number;
  monthlyProbeCredits: number;
  whiteLabelAllowed: boolean;
}

export const PLAN_CATALOG: Record<PlanTier, PlanCatalogEntry> = {
  free: {
    tier: 'free',
    label: 'Free',
    monthlyUsd: 0,
    priceDisplay: '$0',
    ...PLAN_QUOTAS.free,
  },
  pro: {
    tier: 'pro',
    label: 'Pro',
    monthlyUsd: 29,
    priceDisplay: '$29',
    ...PLAN_QUOTAS.pro,
  },
  growth: {
    tier: 'growth',
    label: 'Growth',
    monthlyUsd: 99,
    priceDisplay: '$99',
    ...PLAN_QUOTAS.growth,
  },
  agency: {
    tier: 'agency',
    label: 'Agency',
    monthlyUsd: 249,
    priceDisplay: '$249',
    ...PLAN_QUOTAS.agency,
  },
  enterprise: {
    tier: 'enterprise',
    label: 'Enterprise',
    monthlyUsd: 999,
    priceDisplay: '$999+',
    ...PLAN_QUOTAS.enterprise,
  },
};

export interface WebhookVerificationResult {
  valid: boolean;
  reason?: string;
}

export interface ParsedProviderWebhook {
  orgId: string;
  event: BillingEvent;
  externalSubscriptionId?: string;
}

/**
 * Internal Merchant-of-Record abstraction so Polar.sh can be swapped
 * for Paddle or Stripe without changing control-plane billing logic.
 */
export interface BillingProvider {
  readonly providerId: 'polar' | 'paddle' | 'stripe';
  verifyWebhook(input: {
    rawBody: string;
    headers: Headers;
    secret: string;
    nowSec?: number;
  }): Promise<WebhookVerificationResult>;
  parseWebhook(rawBody: string): ParsedProviderWebhook;
  createCheckoutUrl(input: { orgId: string; plan: PlanTier; returnUrl: string }): Promise<string>;
}

/**
 * Atomic storage contract mirroring Postgres:
 * Implementations MUST insert into `webhook_events ... UNIQUE(external_event_id)
 * ON CONFLICT (external_event_id) DO NOTHING` FIRST inside a single transaction,
 * returning `'duplicate'` without mutating `subscriptions` if no row was inserted
 * (prevents cross-org replay mutation under RLS).
 */
export interface BillingWebhookStore {
  withTransaction<T>(
    orgId: string,
    fn: (tx: {
      hasProcessedEvent(externalEventId: string): Promise<boolean>;
      getSubscription(orgId: string): Promise<SubscriptionState>;
      saveSubscriptionAndRecordEvent(input: {
        state: SubscriptionState;
        provider: string;
        externalEventId: string;
        eventType: string;
        payloadHashHex: string;
        externalSubscriptionId?: string;
      }): Promise<'inserted' | 'duplicate'>;
    }) => Promise<T>,
  ): Promise<T>;
}
