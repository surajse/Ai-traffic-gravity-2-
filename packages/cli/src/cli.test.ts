import test from 'node:test';
import assert from 'node:assert/strict';
import { AuditResultSchema } from '@aitrafficgravity/shared-types';
import { runCli } from './index';

function captureIo() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (line: string) => out.push(line),
      stderr: (line: string) => err.push(line),
    },
  };
}

test('returns exit code 2 on invalid usage or blocked private/non-https URLs', async () => {
  for (const argv of [
    [],
    ['unknown'],
    ['audit'],
    ['audit', 'http://example.com'],
    ['audit', 'https://127.0.0.1'],
    ['audit', 'https://169.254.169.254/latest/meta-data'],
    ['audit', 'example.com', '--unknown-flag'],
  ]) {
    const cap = captureIo();
    const code = await runCli(argv, { io: cap.io });
    assert.equal(code, 2, `expected exit 2 for argv=${argv.join(' ')}`);
    assert.ok(cap.err.length > 0);
  }
});

test('supports --json output matching AuditResultSchema', async () => {
  const cap = captureIo();
  const code = await runCli(['audit', 'example.com', '--json'], {
    io: cap.io,
    resolveAddresses: async () => ['93.184.216.34'],
    fetchImpl: async (input) => {
      const target = String(input);
      if (target.endsWith('/robots.txt')) return new Response('User-agent: *\nAllow: /\n', { status: 200 });
      if (target.endsWith('/license.xml')) return new Response('<rsl/>', { status: 200 });
      if (target.endsWith('/llms.txt')) return new Response('# Docs\nOverview and API documentation.', { status: 200 });
      return new Response(
        `<html><head><script type="application/ld+json">{}</script></head><body>${'hello world '.repeat(90)}</body></html>`,
        { status: 200 },
      );
    },
  });
  assert.equal(code, 0);
  const parsed = AuditResultSchema.parse(JSON.parse(cap.out.join('\n')));
  assert.equal(parsed.domain, 'example.com');
  assert.equal(parsed.score, 100);
});

test('returns non-zero exit code 1 when upstream fetch fails', async () => {
  const cap = captureIo();
  const code = await runCli(['audit', 'example.com'], {
    io: cap.io,
    resolveAddresses: async () => ['93.184.216.34'],
    fetchImpl: async () => {
      throw new Error('simulated timeout');
    },
  });
  assert.equal(code, 1);
  assert.ok(cap.err.some((l) => l.includes('Audit failed')));
});

test('prints human-readable report when --json is omitted and blocks DNS rebinding', async () => {
  const rebind = captureIo();
  const blockedCode = await runCli(['audit', 'internal.example'], {
    io: rebind.io,
    resolveAddresses: async () => ['10.0.0.5'],
  });
  assert.equal(blockedCode, 2);

  const ok = captureIo();
  const okCode = await runCli(['audit', 'example.com'], {
    io: ok.io,
    resolveAddresses: async () => ['93.184.216.34'],
    fetchImpl: async () => new Response('<html><body>Short page</body></html>', { status: 200 }),
  });
  assert.equal(okCode, 0);
  assert.ok(ok.out.join('\n').includes('AI Traffic Gravity Audit — example.com'));
});
