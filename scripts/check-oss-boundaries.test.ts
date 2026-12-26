import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

function runChecker(cwd: string): { status: number; output: string } {
  try {
    const out = execFileSync(process.execPath, [path.resolve('scripts/check-oss-boundaries.mjs')], {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, output: out };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? 1, output: `${e.stdout ?? ''}${e.stderr ?? ''}` };
  }
}

test('hostile regression: boundary scanner catches multiline, export-from, dynamic backtick, .astro, and MIT->AGPLv3 imports', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'atg-boundary-'));
  try {
    const cases: Array<{ rel: string; content: string; expectRule: string }> = [
      {
        rel: 'packages/demo/src/multi.ts',
        content: "import {\n  secret\n} from '../../ee/license';\nexport const x = secret;\n",
        expectRule: 'no-oss-to-ee-import',
      },
      {
        rel: 'packages/demo/src/reexport.ts',
        content: "export { check } from '../../ee/sso';\n",
        expectRule: 'no-oss-to-ee-import',
      },
      {
        rel: 'apps/api/src/dyn.ts',
        content: 'const mod = await import(`../../ee/audit`);\nvoid mod;\n',
        expectRule: 'no-oss-to-ee-import',
      },
      {
        rel: 'apps/marketing-site/src/pages/bad.astro',
        content: "---\nimport { db } from '../../../apps/api/src/db/schema';\n---\n<h1>{db}</h1>\n",
        expectRule: 'no-mit-to-agpl-import',
      },
      {
        rel: 'packages/sdk-node/src/bad.ts',
        content: "import { app } from '../../../apps/ingest-worker/src/index';\nvoid app;\n",
        expectRule: 'no-mit-to-agpl-import',
      },
    ];

    for (const c of cases) {
      const full = path.join(tmp, c.rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, c.content, 'utf8');
    }

    const res = runChecker(tmp);
    assert.equal(res.status, 1, `expected boundary failure, got exit ${res.status}: ${res.output}`);
    for (const c of cases) {
      assert.ok(res.output.includes(c.rel), `missing violation for ${c.rel} in:\n${res.output}`);
      assert.ok(res.output.includes(c.expectRule), `missing rule ${c.expectRule} for ${c.rel} in:\n${res.output}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
