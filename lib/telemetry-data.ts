import type { BotIntent, VerificationStatus } from './schemas';

export interface EngineMetricRow {
  engine: string;
  operator: string;
  verifiedCrawls: number;
  spoofedAttempts: number;
  humanReferrals: number;
  darkAiEstimated: number;
  avgStatus: number;
  attributedRevenueUsd: number;
}

export interface TimeSeriesPoint {
  date: string;
  verifiedCrawls: number;
  humanReferrals: number;
  darkAi: number;
}

export interface BotEventRow {
  id: string;
  timestamp: string;
  botName: string;
  operator: string;
  intent: BotIntent;
  verificationStatus: VerificationStatus;
  matchedProof: string;
  asnOrg: string;
  path: string;
  status: number;
  latencyMs: number;
}

export interface SilentLeakRow {
  path: string;
  retrievalCrawls: number;
  topBot: string;
  httpStatus: number;
  ssrBytes: number;
  issue: string;
  recommendedFix: string;
}

/**
 * Representative sample telemetry aligned to published Cloudflare Radar / SE Ranking /
 * DataDome 2026 benchmarks for previewing the Gravity Command Center before live SDK wiring.
 */
export const SAMPLE_SERIES_30D: TimeSeriesPoint[] = [
  { date: 'Nov 26', verifiedCrawls: 4820, humanReferrals: 64, darkAi: 19 },
  { date: 'Nov 29', verifiedCrawls: 5340, humanReferrals: 72, darkAi: 24 },
  { date: 'Dec 02', verifiedCrawls: 6180, humanReferrals: 85, darkAi: 28 },
  { date: 'Dec 05', verifiedCrawls: 5910, humanReferrals: 89, darkAi: 31 },
  { date: 'Dec 08', verifiedCrawls: 7420, humanReferrals: 112, darkAi: 36 },
  { date: 'Dec 11', verifiedCrawls: 8160, humanReferrals: 129, darkAi: 41 },
  { date: 'Dec 14', verifiedCrawls: 7850, humanReferrals: 118, darkAi: 38 },
  { date: 'Dec 17', verifiedCrawls: 9120, humanReferrals: 147, darkAi: 49 },
  { date: 'Dec 20', verifiedCrawls: 9640, humanReferrals: 162, darkAi: 53 },
  { date: 'Dec 23', verifiedCrawls: 10480, humanReferrals: 184, darkAi: 61 },
];

export const SAMPLE_ENGINE_METRICS: EngineMetricRow[] = [
  {
    engine: 'ChatGPT Search',
    operator: 'OpenAI',
    verifiedCrawls: 28410,
    spoofedAttempts: 9120,
    humanReferrals: 782,
    darkAiEstimated: 214,
    avgStatus: 200,
    attributedRevenueUsd: 2640,
  },
  {
    engine: 'Claude Search',
    operator: 'Anthropic',
    verifiedCrawls: 14920,
    spoofedAttempts: 3840,
    humanReferrals: 218,
    darkAiEstimated: 69,
    avgStatus: 200,
    attributedRevenueUsd: 980,
  },
  {
    engine: 'Perplexity',
    operator: 'Perplexity',
    verifiedCrawls: 21340,
    spoofedAttempts: 4910,
    humanReferrals: 126,
    darkAiEstimated: 44,
    avgStatus: 202,
    attributedRevenueUsd: 490,
  },
  {
    engine: 'Gemini',
    operator: 'Google',
    verifiedCrawls: 10200,
    spoofedAttempts: 1280,
    humanReferrals: 96,
    darkAiEstimated: 28,
    avgStatus: 200,
    attributedRevenueUsd: 310,
  },
  {
    engine: 'Meta AI',
    operator: 'Meta',
    verifiedCrawls: 18420,
    spoofedAttempts: 2140,
    humanReferrals: 21,
    darkAiEstimated: 6,
    avgStatus: 200,
    attributedRevenueUsd: 0,
  },
];

export const SAMPLE_BOT_EVENTS: BotEventRow[] = [
  {
    id: 'evt-01',
    timestamp: '2026-12-24 07:31:04 UTC',
    botName: 'OAI-SearchBot',
    operator: 'OpenAI',
    intent: 'Retrieval',
    verificationStatus: 'Signature-Agent Verified',
    matchedProof: 'Web Bot Auth Ed25519 · openai.com/searchbot.json',
    asnOrg: 'AS8075 Microsoft Corporation',
    path: '/docs/sdk-cloudflare',
    status: 200,
    latencyMs: 38,
  },
  {
    id: 'evt-02',
    timestamp: '2026-12-24 07:30:41 UTC',
    botName: 'GPTBot',
    operator: 'OpenAI',
    intent: 'Training',
    verificationStatus: 'Spoofed / Unverified UA',
    matchedProof: 'IP failed openai.com/gptbot.json CIDR check',
    asnOrg: 'Residential Proxy (unverified)',
    path: '/pricing',
    status: 403,
    latencyMs: 12,
  },
  {
    id: 'evt-03',
    timestamp: '2026-12-24 07:29:18 UTC',
    botName: 'PerplexityBot',
    operator: 'Perplexity',
    intent: 'Retrieval',
    verificationStatus: 'IP/CIDR Verified',
    matchedProof: 'Matched CIDR 44.208.221.0/24',
    asnOrg: 'AS14618 Amazon.com Inc.',
    path: '/pricing',
    status: 403,
    latencyMs: 19,
  },
  {
    id: 'evt-04',
    timestamp: '2026-12-24 07:28:55 UTC',
    botName: 'Claude-SearchBot',
    operator: 'Anthropic',
    intent: 'Retrieval',
    verificationStatus: 'IP/CIDR Verified',
    matchedProof: 'Matched CIDR 34.142.192.0/20',
    asnOrg: 'AS396982 Google Cloud',
    path: '/blog/bot-spoofing-report',
    status: 200,
    latencyMs: 44,
  },
  {
    id: 'evt-05',
    timestamp: '2026-12-24 07:27:12 UTC',
    botName: 'ChatGPT-User',
    operator: 'OpenAI',
    intent: 'User-Fetch',
    verificationStatus: 'Signature-Agent Verified',
    matchedProof: 'Web Bot Auth Ed25519 · 23.98.142.176/28',
    asnOrg: 'AS8075 Microsoft Corporation',
    path: '/docs/rsl-license',
    status: 200,
    latencyMs: 52,
  },
  {
    id: 'evt-06',
    timestamp: '2026-12-24 07:25:49 UTC',
    botName: 'ClaudeBot',
    operator: 'Anthropic',
    intent: 'Training',
    verificationStatus: 'Spoofed / Unverified UA',
    matchedProof: 'IP failed Anthropic official range check',
    asnOrg: 'Unknown Hosting Provider',
    path: '/docs/api',
    status: 403,
    latencyMs: 9,
  },
  {
    id: 'evt-07',
    timestamp: '2026-12-24 07:24:03 UTC',
    botName: 'Bytespider',
    operator: 'ByteDance',
    intent: 'Training',
    verificationStatus: 'IP/CIDR Verified',
    matchedProof: 'Matched CIDR 110.249.201.0/24',
    asnOrg: 'AS138699 ByteDance Ltd.',
    path: '/changelog',
    status: 429,
    latencyMs: 14,
  },
  {
    id: 'evt-08',
    timestamp: '2026-12-24 07:22:30 UTC',
    botName: 'Googlebot',
    operator: 'Google',
    intent: 'Core Search',
    verificationStatus: 'IP/CIDR Verified',
    matchedProof: 'Matched CIDR 66.249.64.0/19',
    asnOrg: 'AS15169 Google LLC',
    path: '/',
    status: 200,
    latencyMs: 31,
  },
];

export const SAMPLE_SILENT_LEAKS: SilentLeakRow[] = [
  {
    path: '/pricing',
    retrievalCrawls: 1842,
    topBot: 'PerplexityBot',
    httpStatus: 403,
    ssrBytes: 0,
    issue: 'WAF rule blocks verified retrieval IP range',
    recommendedFix: 'Whitelist verified PerplexityBot CIDR in Cloudflare WAF rule.',
  },
  {
    path: '/docs/api-reference',
    retrievalCrawls: 1290,
    topBot: 'OAI-SearchBot',
    httpStatus: 200,
    ssrBytes: 184,
    issue: 'Empty client-side SPA shell without server HTML',
    recommendedFix: 'Enable SSR or serve clean Markdown for verified retrieval bots.',
  },
  {
    path: '/comparisons/profound',
    retrievalCrawls: 614,
    topBot: 'Claude-SearchBot',
    httpStatus: 429,
    ssrBytes: 1240,
    issue: 'Aggressive rate limit returning HTTP 429 during peak crawl',
    recommendedFix: 'Raise burst limit for verified retrieval bots or cache HTML at edge.',
  },
];

export const SDK_SNIPPETS: Record<string, { label: string; install: string; code: string }> = {
  cloudflare: {
    label: 'Cloudflare Worker',
    install: 'npm i @aitrafficgravity/cloudflare',
    code: `import { withTrafficGravity } from '@aitrafficgravity/cloudflare';

export default withTrafficGravity({
  apiKey: env.GRAVITY_KEY,
  timeoutMs: 500, // fail-open, zero origin impact
}, {
  async fetch(request, env, ctx) {
    return new Response('OK');
  },
});`,
  },
  nextjs: {
    label: 'Next.js Middleware',
    install: 'npm i @aitrafficgravity/nextjs',
    code: `import { gravityMiddleware } from '@aitrafficgravity/nextjs';

export const middleware = gravityMiddleware({
  apiKey: process.env.GRAVITY_KEY!,
  trustedIpHeader: 'x-vercel-forwarded-for',
  timeoutMs: 500,
});`,
  },
  node: {
    label: 'Express / Hono',
    install: 'npm i @aitrafficgravity/node',
    code: `import express from 'express';
import { trafficGravity } from '@aitrafficgravity/node';

const app = express();
app.use(trafficGravity({
  apiKey: process.env.GRAVITY_KEY!,
  timeoutMs: 500,
}));`,
  },
  docker: {
    label: 'Docker Self-Host',
    install: 'git clone https://github.com/aitrafficgravity/aitrafficgravity',
    code: `cd aitrafficgravity/infra
cp .env.example .env
docker compose up -d

# Dashboard: http://localhost:3000
# Ingest API: http://localhost:8787/v1/ingest`,
  },
};
