const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class TenantIsolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TenantIsolationError';
  }
}

export function assertValidOrgId(orgId: string | null | undefined): string {
  if (typeof orgId !== 'string' || !UUID_RE.test(orgId.trim())) {
    throw new TenantIsolationError('Missing or invalid tenant orgId UUID; refusing query.');
  }
  return orgId.trim().toLowerCase();
}

export interface SqlExecutor {
  query<Row = Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: Row[] }>;
}

export interface TransactionalDb {
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
}

export interface SiteRecord {
  id: string;
  org_id: string;
  domain: string;
  verified_at: string | null;
}

export interface ApiKeyRow {
  id: string;
  org_id: string;
  site_id: string;
  key_prefix: string;
  key_hash_hex: string;
  label: string;
  active: boolean;
}

/**
 * Executes a callback inside a Postgres transaction with transaction-local
 * `app.current_org_id` set via parameterized `set_config` so forced RLS applies strictly.
 */
export async function withTenantContext<T>(
  db: TransactionalDb,
  rawOrgId: string | null | undefined,
  fn: (tx: SqlExecutor, orgId: string) => Promise<T>,
): Promise<T> {
  const orgId = assertValidOrgId(rawOrgId);
  return db.transaction(async (tx) => {
    await tx.query("SELECT set_config('app.current_org_id', $1, true)", [orgId]);
    return fn(tx, orgId);
  });
}

/**
 * Tenant-scoped repository enforcing both parameterized `org_id` predicates
 * and transaction-local Postgres RLS context on every operation.
 */
export function createTenantRepository(db: TransactionalDb) {
  return {
    async listSites(rawOrgId: string): Promise<SiteRecord[]> {
      return withTenantContext(db, rawOrgId, async (tx, orgId) => {
        const res = await tx.query<SiteRecord>(
          'SELECT id, org_id, domain, verified_at FROM sites WHERE org_id = $1 ORDER BY created_at DESC',
          [orgId],
        );
        for (const row of res.rows) {
          if (row.org_id.toLowerCase() !== orgId) {
            throw new TenantIsolationError('Cross-tenant row detected in sites query.');
          }
        }
        return res.rows;
      });
    },

    async getSiteById(rawOrgId: string, siteId: string): Promise<SiteRecord | null> {
      const validSiteId = assertValidOrgId(siteId);
      return withTenantContext(db, rawOrgId, async (tx, orgId) => {
        const res = await tx.query<SiteRecord>(
          'SELECT id, org_id, domain, verified_at FROM sites WHERE org_id = $1 AND id = $2 LIMIT 1',
          [orgId, validSiteId],
        );
        const row = res.rows[0];
        if (!row) return null;
        if (row.org_id.toLowerCase() !== orgId) {
          throw new TenantIsolationError('Cross-tenant row detected in getSiteById.');
        }
        return row;
      });
    },

    async insertApiKeyHash(
      rawOrgId: string,
      input: { siteId: string; keyPrefix: string; keyHashHex: string; label: string },
    ): Promise<ApiKeyRow> {
      const validSiteId = assertValidOrgId(input.siteId);
      if (!/^[0-9a-f]{64}$/i.test(input.keyHashHex)) {
        throw new Error('api_keys requires a 64-char SHA-256 hex digest, never a raw key.');
      }
      return withTenantContext(db, rawOrgId, async (tx, orgId) => {
        const res = await tx.query<ApiKeyRow>(
          `INSERT INTO api_keys (org_id, site_id, key_prefix, key_hash_hex, label, active)
           VALUES ($1, $2, $3, $4, $5, true)
           RETURNING id, org_id, site_id, key_prefix, key_hash_hex, label, active`,
          [orgId, validSiteId, input.keyPrefix, input.keyHashHex.toLowerCase(), input.label],
        );
        const row = res.rows[0];
        if (!row || row.org_id.toLowerCase() !== orgId) {
          throw new TenantIsolationError('Cross-tenant violation while creating API key.');
        }
        return row;
      });
    },
  };
}
