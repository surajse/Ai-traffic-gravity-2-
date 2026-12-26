import {
  boolean,
  date,
  foreignKey,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export type OrgRole = 'owner' | 'admin' | 'member' | 'viewer';

export const orgs = pgTable('orgs', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const orgMemberships = pgTable(
  'org_memberships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => orgs.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').$type<OrgRole>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('org_memberships_org_user_uq').on(t.orgId, t.userId)],
);

export const sites = pgTable(
  'sites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => orgs.id, { onDelete: 'cascade' }),
    domain: text('domain').notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('sites_org_domain_uq').on(t.orgId, t.domain),
    uniqueIndex('sites_org_id_id_uq').on(t.orgId, t.id),
  ],
);

/** Stores SHA-256 hex digest ONLY — raw ingestion keys are never stored. */
export const apiKeys = pgTable(
  'api_keys',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => orgs.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').notNull(),
    keyPrefix: text('key_prefix').notNull(),
    keyHashHex: text('key_hash_hex').notNull().unique(),
    label: text('label').notNull(),
    active: boolean('active').notNull().default(true),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.orgId, t.siteId],
      foreignColumns: [sites.orgId, sites.id],
      name: 'api_keys_org_site_fk',
    }).onDelete('cascade'),
  ],
);

export const subscriptions = pgTable('subscriptions', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id')
    .notNull()
    .unique()
    .references(() => orgs.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull().default('polar'),
  externalSubscriptionId: text('external_subscription_id'),
  plan: text('plan').notNull(),
  status: text('status').notNull(),
  monthlyEventQuota: integer('monthly_event_quota').notNull(),
  probeCreditsRemaining: integer('probe_credits_remaining').notNull().default(0),
  gracePeriodUntil: timestamp('grace_period_until', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

/** Single-transaction idempotency lock via UNIQUE(external_event_id). */
export const webhookEvents = pgTable('webhook_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id')
    .notNull()
    .references(() => orgs.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(),
  externalEventId: text('external_event_id').notNull().unique(),
  eventType: text('event_type').notNull(),
  payloadHashHex: text('payload_hash_hex').notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
});

export const policies = pgTable(
  'policies',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => orgs.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').notNull().unique(),
    rslRatePer1kUsd: numeric('rsl_rate_per_1k_usd', { precision: 10, scale: 4 })
      .notNull()
      .default('0'),
    blockSpoofers: boolean('block_spoofers').notNull().default(true),
    serveMarkdownToRetrieval: boolean('serve_markdown_to_retrieval').notNull().default(false),
    rulesJson: jsonb('rules_json').$type<Record<string, unknown>>().notNull().default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.orgId, t.siteId],
      foreignColumns: [sites.orgId, sites.id],
      name: 'policies_org_site_fk',
    }).onDelete('cascade'),
  ],
);

export const dailySiteRollups = pgTable(
  'daily_site_rollups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .notNull()
      .references(() => orgs.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id').notNull(),
    day: date('day').notNull(),
    totalBotHits: integer('total_bot_hits').notNull().default(0),
    verifiedHits: integer('verified_hits').notNull().default(0),
    spoofedHits: integer('spoofed_hits').notNull().default(0),
    humanAiReferrals: integer('human_ai_referrals').notNull().default(0),
    darkAiEstimated: integer('dark_ai_estimated').notNull().default(0),
    attributedRevenueCents: integer('attributed_revenue_cents').notNull().default(0),
  },
  (t) => [
    uniqueIndex('daily_site_rollups_org_site_day_uq').on(t.orgId, t.siteId, t.day),
    foreignKey({
      columns: [t.orgId, t.siteId],
      foreignColumns: [sites.orgId, sites.id],
      name: 'daily_site_rollups_org_site_fk',
    }).onDelete('cascade'),
  ],
);

/** Every tenant-owned table that MUST enforce forced Postgres RLS. */
export const TENANT_SCOPED_TABLES = [
  'orgs',
  'org_memberships',
  'sites',
  'api_keys',
  'subscriptions',
  'webhook_events',
  'policies',
  'daily_site_rollups',
] as const;

export const dbSchema = {
  orgs,
  users,
  orgMemberships,
  sites,
  apiKeys,
  subscriptions,
  webhookEvents,
  policies,
  dailySiteRollups,
};
