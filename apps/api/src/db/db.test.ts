import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getTableColumns } from 'drizzle-orm';
import { TENANT_SCOPED_TABLES, apiKeys, webhookEvents } from './schema';
import {
  TenantIsolationError,
  assertValidOrgId,
  createTenantRepository,
  type SqlExecutor,
} from './tenant-repo';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'apps',
  'api',
  'src',
  'db',
  'migrations',
  '0001_init_rls.sql',
);

const ORG_A = '11111111-1111-4111-8111-111111111111';
const ORG_B = '22222222-2222-4222-8222-222222222222';
const SITE_A = '33333333-3333-4333-8333-333333333333';

test('0001_init_rls.sql enables and forces org_id RLS on every tenant table', () => {
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  for (const table of TENANT_SCOPED_TABLES) {
    assert.ok(
      sql.includes(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`),
      `missing ENABLE ROW LEVEL SECURITY for ${table}`,
    );
    assert.ok(
      sql.includes(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`),
      `missing FORCE ROW LEVEL SECURITY for ${table}`,
    );
    const col = table === 'orgs' ? 'id' : 'org_id';
    assert.ok(
      sql.includes(`${col} = NULLIF(current_setting('app.current_org_id', true), '')::uuid`),
      `missing NULLIF-guarded current_setting org isolation predicate for ${table}`,
    );
  }
  assert.ok(sql.includes('external_event_id text NOT NULL UNIQUE'));
});

test('apiKeys stores hash-only column and webhookEvents defines unique externalEventId', () => {
  const apiKeyCols = Object.keys(getTableColumns(apiKeys));
  assert.ok(apiKeyCols.includes('keyHashHex'));
  assert.ok(!apiKeyCols.includes('rawKey'));
  assert.ok(!apiKeyCols.includes('apiKey'));

  const webhookCols = getTableColumns(webhookEvents);
  assert.equal(webhookCols.externalEventId.isUnique, true);
});

test('tenant repository fails closed on missing/invalid orgId and blocks cross-tenant rows', async () => {
  const executed: Array<{ sql: string; params?: readonly unknown[] }> = [];
  const fakeDb = (returnRows: unknown[]) => ({
    async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T> {
      return fn({
        async query<Row>(sql: string, params?: readonly unknown[]) {
          executed.push({ sql, params });
          return { rows: sql.includes('set_config') ? ([] as Row[]) : (returnRows as Row[]) };
        },
      });
    },
  });

  for (const bad of ['', '   ', 'not-a-uuid', "'; DROP TABLE sites;--"]) {
    assert.throws(() => assertValidOrgId(bad), TenantIsolationError);
    await assert.rejects(
      () => createTenantRepository(fakeDb([])).listSites(bad),
      TenantIsolationError,
    );
  }

  // Cross-tenant row leaked by a faulty query must still fail closed at repository boundary
  await assert.rejects(
    () =>
      createTenantRepository(
        fakeDb([{ id: SITE_A, org_id: ORG_B, domain: 'other.example', verified_at: null }]),
      ).listSites(ORG_A),
    TenantIsolationError,
  );

  assert.equal(
    executed.some((e) => e.sql.includes("set_config('app.current_org_id', $1, true)") && e.params?.[0] === ORG_A),
    true,
  );

  // Rejects raw unhashed key passed into insertApiKeyHash
  await assert.rejects(
    () =>
      createTenantRepository(fakeDb([])).insertApiKeyHash(ORG_A, {
        siteId: SITE_A,
        keyPrefix: 'atg_live_',
        keyHashHex: 'atg_live_plaintext_secret',
        label: 'prod',
      }),
    /SHA-256 hex digest/,
  );
});
