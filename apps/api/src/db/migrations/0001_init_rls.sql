-- AI Traffic Gravity — Week 3 Initial Schema & Mandatory Multi-Tenant RLS Migration
-- Target: Neon Postgres / Postgres 16 (AGPLv3 control plane)
-- Do NOT execute directly against production without explicit human confirmation.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS orgs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS org_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_org_memberships_user_id ON org_memberships(user_id);

CREATE TABLE IF NOT EXISTS sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  domain text NOT NULL,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, domain),
  UNIQUE (org_id, id)
);
CREATE INDEX IF NOT EXISTS idx_sites_org_id ON sites(org_id);

-- Stores SHA-256 hex digest ONLY; raw ingestion keys are never persisted.
CREATE TABLE IF NOT EXISTS api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  site_id uuid NOT NULL,
  key_prefix text NOT NULL,
  key_hash_hex text NOT NULL UNIQUE CHECK (key_hash_hex ~ '^[0-9a-f]{64}$'),
  label text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  last_used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (org_id, site_id) REFERENCES sites(org_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_api_keys_org_site ON api_keys(org_id, site_id);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL UNIQUE REFERENCES orgs(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'polar',
  external_subscription_id text,
  plan text NOT NULL CHECK (plan IN ('free', 'pro', 'growth', 'agency', 'enterprise')),
  status text NOT NULL CHECK (status IN ('none', 'trialing', 'active', 'past_due', 'grace_period', 'canceled', 'revoked')),
  monthly_event_quota integer NOT NULL CHECK (monthly_event_quota > 0),
  probe_credits_remaining integer NOT NULL DEFAULT 0 CHECK (probe_credits_remaining >= 0),
  grace_period_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Hard idempotency lock for billing webhooks inside a single transaction.
CREATE TABLE IF NOT EXISTS webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  provider text NOT NULL,
  external_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  payload_hash_hex text NOT NULL CHECK (payload_hash_hex ~ '^[0-9a-f]{64}$'),
  processed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_webhook_events_org_id ON webhook_events(org_id);

CREATE TABLE IF NOT EXISTS policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  site_id uuid NOT NULL UNIQUE,
  rsl_rate_per_1k_usd numeric(10, 4) NOT NULL DEFAULT 0 CHECK (rsl_rate_per_1k_usd >= 0),
  block_spoofers boolean NOT NULL DEFAULT true,
  serve_markdown_to_retrieval boolean NOT NULL DEFAULT false,
  rules_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (org_id, site_id) REFERENCES sites(org_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_policies_org_id ON policies(org_id);

CREATE TABLE IF NOT EXISTS daily_site_rollups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  site_id uuid NOT NULL,
  day date NOT NULL,
  total_bot_hits integer NOT NULL DEFAULT 0 CHECK (total_bot_hits >= 0),
  verified_hits integer NOT NULL DEFAULT 0 CHECK (verified_hits >= 0),
  spoofed_hits integer NOT NULL DEFAULT 0 CHECK (spoofed_hits >= 0),
  human_ai_referrals integer NOT NULL DEFAULT 0 CHECK (human_ai_referrals >= 0),
  dark_ai_estimated integer NOT NULL DEFAULT 0 CHECK (dark_ai_estimated >= 0),
  attributed_revenue_cents integer NOT NULL DEFAULT 0 CHECK (attributed_revenue_cents >= 0),
  UNIQUE (org_id, site_id, day),
  FOREIGN KEY (org_id, site_id) REFERENCES sites(org_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_daily_site_rollups_org_day ON daily_site_rollups(org_id, day DESC);

-- ============================================================================
-- Mandatory Row-Level Security (RLS) scoped strictly to app.current_org_id
-- ============================================================================

ALTER TABLE orgs ENABLE ROW LEVEL SECURITY;
ALTER TABLE orgs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS orgs_tenant_isolation ON orgs;
CREATE POLICY orgs_tenant_isolation ON orgs
  USING (id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE org_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_memberships FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS org_memberships_tenant_isolation ON org_memberships;
CREATE POLICY org_memberships_tenant_isolation ON org_memberships
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE sites ENABLE ROW LEVEL SECURITY;
ALTER TABLE sites FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sites_tenant_isolation ON sites;
CREATE POLICY sites_tenant_isolation ON sites
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE api_keys FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS api_keys_tenant_isolation ON api_keys;
CREATE POLICY api_keys_tenant_isolation ON api_keys
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS subscriptions_tenant_isolation ON subscriptions;
CREATE POLICY subscriptions_tenant_isolation ON subscriptions
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_events FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS webhook_events_tenant_isolation ON webhook_events;
CREATE POLICY webhook_events_tenant_isolation ON webhook_events
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE policies FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS policies_tenant_isolation ON policies;
CREATE POLICY policies_tenant_isolation ON policies
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);

ALTER TABLE daily_site_rollups ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_site_rollups FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS daily_site_rollups_tenant_isolation ON daily_site_rollups;
CREATE POLICY daily_site_rollups_tenant_isolation ON daily_site_rollups
  USING (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid)
  WITH CHECK (org_id = NULLIF(current_setting('app.current_org_id', true), '')::uuid);
