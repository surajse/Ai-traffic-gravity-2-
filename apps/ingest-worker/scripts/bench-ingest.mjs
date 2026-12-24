#!/usr/bin/env node
/**
 * Repeatable hot-path CPU & latency micro-benchmark for apps/ingest-worker.
 * Reports both pure pre-compiled CIDR verification and full POST /v1/ingest route overhead.
 */
import { performance } from 'node:perf_hooks';
import { createBotVerifier } from '../../../packages/verifier/src/index.ts';
import { ColdEventBatcher, createIngestApp, hashIngestKey } from '../src/index.ts';

const VERIFY_ITERS = 5000;
const ROUTE_ITERS = 2000;
const WARMUP = 200;
const TARGET_BUDGET_MS = 1.5;

const percentile = (sorted, p) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;

// 1. Pre-compiled CIDR + UA verification hot path
const verifier = createBotVerifier();
for (let i = 0; i < WARMUP; i++) {
  verifier.classify({ userAgent: 'OAI-SearchBot/1.0 (+https://openai.com/searchbot)', ip: '135.234.64.10' });
}
const verifySamples = [];
const vCpuBefore = process.cpuUsage();
for (let i = 0; i < VERIFY_ITERS; i++) {
  const t0 = performance.now();
  verifier.classify({ userAgent: 'OAI-SearchBot/1.0 (+https://openai.com/searchbot)', ip: '135.234.64.10' });
  verifySamples.push(performance.now() - t0);
}
const vCpuDelta = process.cpuUsage(vCpuBefore);
verifySamples.sort((a, b) => a - b);
const vAvgCpu = (vCpuDelta.user + vCpuDelta.system) / 1000 / VERIFY_ITERS;
const vP50 = percentile(verifySamples, 0.5);
const vP95 = percentile(verifySamples, 0.95);
const vP99 = percentile(verifySamples, 0.99);

// 2. Full Hono POST /v1/ingest route (auth SHA-256 + bounded stream read + Zod + verify + IP hash + WAE + R2 enqueue)
const siteId = '11111111-1111-4111-8111-111111111111';
const rawKey = 'atg_bench_key_placeholder';
const keyHash = await hashIngestKey(rawKey, 'bench-pepper');
const batcher = new ColdEventBatcher(
  { async put() {} },
  { maxBatchSize: 100_000, maxFlushMs: 600_000, maxBufferCap: 500 },
);
const app = createIngestApp({
  apiKeyStore: {
    lookupByHash: async (hash) =>
      hash === keyHash ? { keyHashHex: keyHash, siteId, orgId: 'org-bench', active: true } : null,
  },
  analytics: { writeDataPoint() {} },
  batcher,
  verifier,
  dailyIpSalt: 'bench-salt-2026-12-24',
  apiKeyPepper: 'bench-pepper',
});

const payload = JSON.stringify({
  siteId,
  events: [
    {
      ts: '2026-12-24T12:00:00.000Z',
      path: '/pricing',
      method: 'GET',
      status: 200,
      userAgent: 'OAI-SearchBot/1.0 (+https://openai.com/searchbot)',
      ipHashDaily: 'b'.repeat(64),
      latencyMs: 9,
      bytes: 2048,
      samplingWeight: 1,
    },
  ],
});
const headers = {
  'x-api-key': rawKey,
  'content-type': 'application/json',
  'cf-connecting-ip': '135.234.64.10',
};

for (let i = 0; i < WARMUP; i++) {
  const res = await app.request('http://localhost/v1/ingest', { method: 'POST', headers, body: payload });
  if (res.status !== 202) throw new Error(`Warmup failed: ${res.status}`);
}

const routeSamples = [];
const rCpuBefore = process.cpuUsage();
const wallBefore = performance.now();
for (let i = 0; i < ROUTE_ITERS; i++) {
  const t0 = performance.now();
  const res = await app.request('http://localhost/v1/ingest', { method: 'POST', headers, body: payload });
  const dt = performance.now() - t0;
  if (res.status !== 202) throw new Error(`Bench request failed: ${res.status}`);
  routeSamples.push(dt);
}
const wallTotalMs = performance.now() - wallBefore;
const rCpuDelta = process.cpuUsage(rCpuBefore);
routeSamples.sort((a, b) => a - b);
const rAvgCpu = (rCpuDelta.user + rCpuDelta.system) / 1000 / ROUTE_ITERS;
const rP50 = percentile(routeSamples, 0.5);
const rP95 = percentile(routeSamples, 0.95);
const rP99 = percentile(routeSamples, 0.99);

console.log(
  `VERIFY_BENCH iterations=${VERIFY_ITERS} avgCpuMs=${vAvgCpu.toFixed(5)} p50Ms=${vP50.toFixed(5)} p95Ms=${vP95.toFixed(5)} p99Ms=${vP99.toFixed(5)}`,
);
console.log(
  `INGEST_ROUTE_BENCH iterations=${ROUTE_ITERS} wallTotalMs=${wallTotalMs.toFixed(2)} avgCpuMs=${rAvgCpu.toFixed(4)} p50Ms=${rP50.toFixed(4)} p95Ms=${rP95.toFixed(4)} p99Ms=${rP99.toFixed(4)} budgetMs=${TARGET_BUDGET_MS}`,
);

if (vP99 >= 0.1 || rAvgCpu >= TARGET_BUDGET_MS || rP95 >= TARGET_BUDGET_MS) {
  console.error('FAIL: Hot path exceeded CPU/latency target budget.');
  process.exit(1);
}
console.log(`PASS: verifyOnly p99 (${vP99.toFixed(5)} ms) and full route avgCPU (${rAvgCpu.toFixed(4)} ms) / p95 (${rP95.toFixed(4)} ms) are well under ${TARGET_BUDGET_MS} ms.`);
