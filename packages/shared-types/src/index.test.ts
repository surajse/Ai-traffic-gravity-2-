import test from 'node:test';
import assert from 'node:assert/strict';
import * as fc from 'fast-check';
import {
  ALLOWED_BILLING_TRANSITIONS,
  IngestBatchSchema,
  MAX_INGEST_BATCH_EVENTS,
  PLAN_QUOTAS,
  transitionSubscription,
  type BillingEventType,
  type PlanTier,
  type SubscriptionState,
  type SubscriptionStatus,
} from './index';

function baseState(overrides?: Partial<SubscriptionState>): SubscriptionState {
  return {
    orgId: 'org-1',
    plan: 'free',
    status: 'none',
    monthlyEventQuota: PLAN_QUOTAS.free.monthlyEventQuota,
    probeCreditsRemaining: 0,
    gracePeriodUntil: null,
    processedEventIds: [],
    updatedAt: '2026-12-24T00:00:00.000Z',
    ...overrides,
  };
}

test('billing state machine rejects duplicate webhook events and illegal transitions', () => {
  const s0 = baseState();

  const activated = transitionSubscription(s0, {
    externalEventId: 'evt_1',
    type: 'subscription.activated',
    plan: 'pro',
    occurredAt: '2026-12-24T01:00:00.000Z',
    gracePeriodDays: 7,
  });
  assert.equal(activated.ok, true);
  assert.equal(activated.ok && activated.applied, true);
  if (!activated.ok) return;

  assert.equal(activated.state.plan, 'pro');
  assert.equal(activated.state.monthlyEventQuota, PLAN_QUOTAS.pro.monthlyEventQuota);
  assert.equal(activated.state.probeCreditsRemaining, PLAN_QUOTAS.pro.monthlyProbeCredits);

  // Replay exact same externalEventId -> idempotent no-op
  const replay = transitionSubscription(activated.state, {
    externalEventId: 'evt_1',
    type: 'subscription.activated',
    plan: 'agency',
    occurredAt: '2026-12-24T01:05:00.000Z',
    gracePeriodDays: 7,
  });
  assert.equal(replay.ok, true);
  assert.equal(replay.ok && replay.applied, false);
  assert.equal(replay.state.plan, 'pro');

  // Cancel -> attempting renewal without reactivation MUST fail
  const canceled = transitionSubscription(activated.state, {
    externalEventId: 'evt_2',
    type: 'subscription.canceled',
    plan: 'pro',
    occurredAt: '2026-12-24T02:00:00.000Z',
    gracePeriodDays: 7,
  });
  assert.equal(canceled.ok, true);
  if (!canceled.ok) return;
  assert.equal(canceled.state.plan, 'free');
  assert.equal(canceled.state.probeCreditsRemaining, 0);

  const illegalRenewal = transitionSubscription(canceled.state, {
    externalEventId: 'evt_3',
    type: 'subscription.renewed',
    plan: 'pro',
    occurredAt: '2026-12-24T03:00:00.000Z',
    gracePeriodDays: 7,
  });
  assert.equal(illegalRenewal.ok, false);
  if (!illegalRenewal.ok) {
    assert.equal(illegalRenewal.reason, 'illegal_transition');
  }
});

test('fast-check: random billing event sequences preserve quota, credit, and idempotency invariants', () => {
  const statuses: SubscriptionStatus[] = [
    'none',
    'trialing',
    'active',
    'past_due',
    'grace_period',
    'canceled',
    'revoked',
  ];
  const eventTypes: BillingEventType[] = [
    'subscription.trial_started',
    'subscription.activated',
    'subscription.renewed',
    'subscription.plan_changed',
    'subscription.payment_failed',
    'subscription.grace_started',
    'subscription.canceled',
    'subscription.revoked',
    'subscription.reactivated',
  ];
  const plans: PlanTier[] = ['free', 'pro', 'growth', 'agency', 'enterprise'];

  fc.assert(
    fc.property(
      fc.constantFrom(...statuses),
      fc.array(
        fc.record({
          externalEventId: fc.constantFrom('e1', 'e2', 'e3', 'e4', 'e5', 'e6'),
          type: fc.constantFrom(...eventTypes),
          plan: fc.constantFrom(...plans),
          occurredAt: fc.constant('2026-12-24T12:00:00.000Z'),
          gracePeriodDays: fc.integer({ min: 1, max: 14 }),
        }),
        { minLength: 1, maxLength: 12 },
      ),
      (startStatus, events) => {
        let state = baseState({ status: startStatus });
        const seen = new Set<string>();

        for (const ev of events) {
          const prevStatus = state.status;
          const res = transitionSubscription(state, ev);
          const alreadyProcessed = seen.has(ev.externalEventId);

          if (alreadyProcessed) {
            assert.equal(res.ok, true);
            assert.equal(res.ok && res.applied, false);
            assert.deepEqual(res.state, state);
          } else {
            const expectedNext = ALLOWED_BILLING_TRANSITIONS[prevStatus]?.[ev.type];
            if (!expectedNext) {
              assert.equal(res.ok, false);
              assert.deepEqual(res.state, state);
            } else {
              assert.equal(res.ok, true);
              assert.equal(res.ok && res.applied, true);
              assert.equal(res.state.status, expectedNext);
              seen.add(ev.externalEventId);
              if (expectedNext === 'canceled' || expectedNext === 'revoked') {
                assert.equal(res.state.plan, 'free');
                assert.equal(res.state.probeCreditsRemaining, 0);
              }
              assert.ok(res.state.monthlyEventQuota > 0);
              assert.ok(res.state.probeCreditsRemaining >= 0);
            }
          }
          state = res.state;
        }
      },
    ),
    { numRuns: 1000 },
  );
});

test('IngestBatchSchema enforces batch bounds and rejects invalid raw IPs in ipHashDaily', () => {
  const validEvent = {
    ts: '2026-12-24T00:00:00.000Z',
    path: '/pricing',
    method: 'GET' as const,
    status: 200,
    userAgent: 'OAI-SearchBot/1.0',
    ipHashDaily: 'a1b2c3d4e5f60718293a4b5c6d7e8f90',
    latencyMs: 12,
    bytes: 4096,
    samplingWeight: 1,
  };

  assert.equal(IngestBatchSchema.safeParse({ events: [validEvent] }).success, true);
  assert.equal(IngestBatchSchema.safeParse({ events: [] }).success, false);
  assert.equal(
    IngestBatchSchema.safeParse({
      events: Array.from({ length: MAX_INGEST_BATCH_EVENTS + 1 }, () => validEvent),
    }).success,
    false,
  );
  // Raw IPv4 dotted quad MUST be rejected as ipHashDaily
  assert.equal(
    IngestBatchSchema.safeParse({
      events: [{ ...validEvent, ipHashDaily: '135.234.64.10' }],
    }).success,
    false,
  );
});
