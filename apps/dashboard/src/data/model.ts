import { BOT_REGISTRY } from '@aitrafficgravity/bot-registry';
import {
  MetricsResponseSchema,
  type BotIntent,
  type MetricsResponse,
  type VerificationStatus,
} from '@aitrafficgravity/shared-types';

export interface DailyTrafficPoint {
  date: string;
  verifiedBots: number;
  spoofedHits: number;
  humanReferrals: number;
  darkAiEstimated: number;
}

export interface BotInspectionRow {
  id: string;
  token: string;
  operator: string;
  intent: BotIntent;
  asnOrg: string;
  verificationStatus: VerificationStatus;
  verifiedHits: number;
  spoofedHits: number;
  humanReferrals: number;
  avgStatus: number;
  matchedCidr: string;
  signatureAgent: boolean;
  lastSeen: string;
}

export interface BillingTier {
  id: string;
  name: string;
  priceLabel: string;
  cadence: string;
  eventsLabel: string;
  highlights: string[];
  current?: boolean;
}

export interface ApiKeySummary {
  id: string;
  label: string;
  prefix: string;
  hashPreview: string;
  siteDomain: string;
  status: 'Active' | 'Revoked';
  lastUsed: string;
}

export interface DashboardBundle {
  mode: 'live' | 'demo';
  metrics: MetricsResponse;
  trend: DailyTrafficPoint[];
  rows: BotInspectionRow[];
  apiKeys: ApiKeySummary[];
}

export const BILLING_TIERS: BillingTier[] = [
  {
    id: 'free',
    name: 'Free',
    priceLabel: '$0',
    cadence: '/mo',
    eventsLabel: '50K verified events/mo',
    highlights: ['1 site property', 'IP/CIDR & Web Bot Auth checks', 'robots.txt & WAF exports'],
    current: true,
  },
  {
    id: 'pro',
    name: 'Pro',
    priceLabel: '$29',
    cadence: '/mo',
    eventsLabel: '1M verified events/mo',
    highlights: ['5 site properties', 'Dark AI attribution estimates', '90-day cold archive rollups'],
  },
  {
    id: 'growth',
    name: 'Growth',
    priceLabel: '$99',
    cadence: '/mo',
    eventsLabel: '10M verified events/mo',
    highlights: ['25 site properties', 'Upstash-cached analytics SQL', 'Revenue webhook attribution'],
  },
  {
    id: 'agency',
    name: 'Agency',
    priceLabel: '$249',
    cadence: '/mo',
    eventsLabel: '40M verified events/mo',
    highlights: ['Unlimited client sites', 'Multi-org workspace isolation', 'Scheduled CSV/JSON exports'],
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    priceLabel: '$999+',
    cadence: '/mo',
    eventsLabel: 'Custom edge volume',
    highlights: ['Dedicated R2 bucket & SLA', 'SSO/SCIM & audit logs (ee)', 'Air-gapped self-host license'],
  },
];

const DEMO_TREND: DailyTrafficPoint[] = [
  { date: 'Dec 13', verifiedBots: 3820, spoofedHits: 410, humanReferrals: 612, darkAiEstimated: 148 },
  { date: 'Dec 14', verifiedBots: 4190, spoofedHits: 525, humanReferrals: 688, darkAiEstimated: 171 },
  { date: 'Dec 15', verifiedBots: 3960, spoofedHits: 380, humanReferrals: 641, darkAiEstimated: 159 },
  { date: 'Dec 16', verifiedBots: 4540, spoofedHits: 602, humanReferrals: 744, darkAiEstimated: 194 },
  { date: 'Dec 17', verifiedBots: 4880, spoofedHits: 495, humanReferrals: 802, darkAiEstimated: 215 },
  { date: 'Dec 18', verifiedBots: 5120, spoofedHits: 540, humanReferrals: 869, darkAiEstimated: 238 },
  { date: 'Dec 19', verifiedBots: 4790, spoofedHits: 465, humanReferrals: 790, darkAiEstimated: 204 },
  { date: 'Dec 20', verifiedBots: 5340, spoofedHits: 610, humanReferrals: 912, darkAiEstimated: 256 },
  { date: 'Dec 21', verifiedBots: 5610, spoofedHits: 520, humanReferrals: 978, darkAiEstimated: 279 },
  { date: 'Dec 22', verifiedBots: 5490, spoofedHits: 448, humanReferrals: 944, darkAiEstimated: 264 },
  { date: 'Dec 23', verifiedBots: 5980, spoofedHits: 575, humanReferrals: 1065, darkAiEstimated: 298 },
  { date: 'Dec 24', verifiedBots: 6240, spoofedHits: 532, humanReferrals: 1124, darkAiEstimated: 312 },
  { date: 'Dec 25', verifiedBots: 5890, spoofedHits: 490, humanReferrals: 1041, darkAiEstimated: 287 },
  { date: 'Dec 26', verifiedBots: 6430, spoofedHits: 544, humanReferrals: 1188, darkAiEstimated: 326 },
];

const DEMO_ROWS: BotInspectionRow[] = [
  {
    id: 'oai-searchbot',
    token: 'OAI-SearchBot',
    operator: 'OpenAI',
    intent: 'Retrieval',
    asnOrg: 'AS8075 Microsoft Corporation',
    verificationStatus: 'Signature-Agent Verified',
    verifiedHits: 18420,
    spoofedHits: 1240,
    humanReferrals: 4980,
    avgStatus: 200,
    matchedCidr: '20.171.206.0/24',
    signatureAgent: true,
    lastSeen: '2m ago',
  },
  {
    id: 'googlebot',
    token: 'Googlebot',
    operator: 'Google',
    intent: 'Core Search',
    asnOrg: 'AS15169 Google LLC',
    verificationStatus: 'IP/CIDR Verified',
    verifiedHits: 24180,
    spoofedHits: 920,
    humanReferrals: 4120,
    avgStatus: 200,
    matchedCidr: '66.249.64.0/19',
    signatureAgent: false,
    lastSeen: '1m ago',
  },
  {
    id: 'perplexitybot',
    token: 'PerplexityBot',
    operator: 'Perplexity',
    intent: 'Retrieval',
    asnOrg: 'AS14618 Amazon.com Inc.',
    verificationStatus: 'IP/CIDR Verified',
    verifiedHits: 11260,
    spoofedHits: 640,
    humanReferrals: 2140,
    avgStatus: 200,
    matchedCidr: '44.208.221.0/24',
    signatureAgent: true,
    lastSeen: '4m ago',
  },
  {
    id: 'chatgpt-user',
    token: 'ChatGPT-User',
    operator: 'OpenAI',
    intent: 'User-Fetch',
    asnOrg: 'AS8075 Microsoft Corporation',
    verificationStatus: 'Signature-Agent Verified',
    verifiedHits: 6380,
    spoofedHits: 180,
    humanReferrals: 1090,
    avgStatus: 200,
    matchedCidr: '23.98.142.176/28',
    signatureAgent: true,
    lastSeen: '6m ago',
  },
  {
    id: 'claude-searchbot',
    token: 'Claude-SearchBot',
    operator: 'Anthropic',
    intent: 'Retrieval',
    asnOrg: 'AS396982 Google Cloud',
    verificationStatus: 'IP/CIDR Verified',
    verifiedHits: 5890,
    spoofedHits: 215,
    humanReferrals: 640,
    avgStatus: 200,
    matchedCidr: '34.142.192.0/20',
    signatureAgent: false,
    lastSeen: '9m ago',
  },
  {
    id: 'gptbot',
    token: 'GPTBot',
    operator: 'OpenAI',
    intent: 'Training',
    asnOrg: 'AS8075 Microsoft Corporation',
    verificationStatus: 'Spoofed / Unverified UA',
    verifiedHits: 2190,
    spoofedHits: 2480,
    humanReferrals: 0,
    avgStatus: 403,
    matchedCidr: 'Unmatched ASN',
    signatureAgent: false,
    lastSeen: '3m ago',
  },
  {
    id: 'claudebot',
    token: 'ClaudeBot',
    operator: 'Anthropic',
    intent: 'Training',
    asnOrg: 'AS396982 Google Cloud',
    verificationStatus: 'IP/CIDR Verified',
    verifiedHits: 1920,
    spoofedHits: 420,
    humanReferrals: 0,
    avgStatus: 429,
    matchedCidr: '34.74.0.0/16',
    signatureAgent: false,
    lastSeen: '14m ago',
  },
  {
    id: 'bytespider',
    token: 'Bytespider',
    operator: 'ByteDance',
    intent: 'Training',
    asnOrg: 'AS138699 ByteDance Ltd.',
    verificationStatus: 'Spoofed / Unverified UA',
    verifiedHits: 1060,
    spoofedHits: 1041,
    humanReferrals: 0,
    avgStatus: 403,
    matchedCidr: 'Unmatched ASN',
    signatureAgent: false,
    lastSeen: '11m ago',
  },
];

const DEMO_KEYS: ApiKeySummary[] = [
  {
    id: 'key-prod',
    label: 'Cloudflare Worker (Production)',
    prefix: 'atg_live_9f2a',
    hashPreview: 'sha256:8e4d…91c2',
    siteDomain: 'aitrafficgravity.com',
    status: 'Active',
    lastUsed: '42s ago',
  },
  {
    id: 'key-staging',
    label: 'Next.js Edge Middleware (Staging)',
    prefix: 'atg_test_3c18',
    hashPreview: 'sha256:1b7a…40ef',
    siteDomain: 'staging.aitrafficgravity.com',
    status: 'Active',
    lastUsed: '18m ago',
  },
  {
    id: 'key-old',
    label: 'Legacy Node Collector',
    prefix: 'atg_live_1d04',
    hashPreview: 'sha256:73a9…e205',
    siteDomain: 'aitrafficgravity.com',
    status: 'Revoked',
    lastUsed: '9d ago',
  },
];

export function buildDemoBundle(): DashboardBundle {
  const verifiedSum = DEMO_ROWS.reduce((acc, r) => acc + r.verifiedHits, 0);
  const spoofedSum = DEMO_ROWS.reduce((acc, r) => acc + r.spoofedHits, 0);
  const totalBotHits = verifiedSum + spoofedSum;
  const humanAiReferrals = DEMO_ROWS.reduce((acc, r) => acc + r.humanReferrals, 0);

  const metrics: MetricsResponse = {
    siteId: '00000000-0000-4000-8000-000000000001',
    range: '30d',
    totalBotHits,
    verifiedPct: Math.round((verifiedSum / totalBotHits) * 1000) / 10,
    spoofedHits: spoofedSum,
    humanAiReferrals,
    crawlToReferRatio:
      humanAiReferrals > 0 ? Math.round((verifiedSum / humanAiReferrals) * 10) / 10 : null,
    byEngine: DEMO_ROWS.map((r) => ({
      engine: r.token,
      operator: r.operator,
      verifiedCrawls: r.verifiedHits,
      spoofedAttempts: r.spoofedHits,
      humanReferrals: r.humanReferrals,
      darkAiEstimated: Math.round(r.humanReferrals * 0.24),
      avgStatus: r.avgStatus,
      attributedRevenueUsd: r.humanReferrals * 2.15,
    })),
    generatedAt: '2026-12-26T12:00:00.000Z',
  };

  return {
    mode: 'demo',
    metrics: MetricsResponseSchema.parse(metrics),
    trend: DEMO_TREND,
    rows: DEMO_ROWS,
    apiKeys: DEMO_KEYS,
  };
}

function safeApiBaseUrl(raw: string): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (u.protocol === 'https:' || (u.protocol === 'http:' && local)) {
      return `${u.origin}${u.pathname}`.replace(/\/+$/, '');
    }
    return null;
  } catch {
    return null;
  }
}

export async function loadDashboardBundle(): Promise<DashboardBundle> {
  const baseUrl = safeApiBaseUrl((import.meta.env.VITE_API_BASE_URL ?? '').trim());
  if (!baseUrl) {
    return buildDemoBundle();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${baseUrl}/v1/metrics?range=30d`, {
      signal: controller.signal,
      redirect: 'manual',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return buildDemoBundle();
    const rawText = await res.text();
    if (rawText.length > 1_000_000) return buildDemoBundle();
    const parsed = MetricsResponseSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) return buildDemoBundle();

    const demo = buildDemoBundle();
    const rows: BotInspectionRow[] = parsed.data.byEngine.map((eng) => {
      const reg = BOT_REGISTRY.find((b) => b.token.toLowerCase() === eng.engine.toLowerCase());
      return {
        id: reg?.id ?? eng.engine.toLowerCase(),
        token: eng.engine,
        operator: eng.operator,
        intent: reg?.intent ?? 'Retrieval',
        asnOrg: reg?.asnOrg ?? 'Verified ASN',
        verificationStatus:
          eng.spoofedAttempts > eng.verifiedCrawls
            ? 'Spoofed / Unverified UA'
            : reg?.signatureAgentSupported
              ? 'Signature-Agent Verified'
              : 'IP/CIDR Verified',
        verifiedHits: eng.verifiedCrawls,
        spoofedHits: eng.spoofedAttempts,
        humanReferrals: eng.humanReferrals,
        avgStatus: eng.avgStatus,
        matchedCidr: reg?.sampleCidrs[0] ?? 'Official Feed',
        signatureAgent: Boolean(reg?.signatureAgentSupported),
        lastSeen: 'live',
      };
    });

    return {
      mode: 'live',
      metrics: parsed.data,
      trend: demo.trend,
      rows,
      apiKeys: [],
    };
  } catch {
    return buildDemoBundle();
  } finally {
    clearTimeout(timer);
  }
}
