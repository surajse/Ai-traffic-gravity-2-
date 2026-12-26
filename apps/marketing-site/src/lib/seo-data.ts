import {
  BOT_REGISTRY,
  DEFAULT_POLICY_ACTIONS,
  type BotRegistryEntry,
} from '@aitrafficgravity/bot-registry';
import { generateCloudflareWaf, generateRobotsTxt } from '@aitrafficgravity/policy';

import {
  MetricsResponseSchema,
  type MetricsResponse,
} from '@aitrafficgravity/shared-types';

export const SITE_URL = 'https://aitrafficgravity.com';

export const LIVE_REPLAY_METRICS: MetricsResponse = MetricsResponseSchema.parse({
  siteId: 'aitrafficgravity.com',
  range: '24h',
  totalBotHits: 350,
  verifiedPct: 71.4,
  spoofedHits: 100,
  humanAiReferrals: 100,
  crawlToReferRatio: 2.5,
  byEngine: [
    {
      engine: 'OAI-SearchBot',
      operator: 'OpenAI',
      verifiedCrawls: 100,
      spoofedAttempts: 40,
      humanReferrals: 40,
      darkAiEstimated: 20,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    },
    {
      engine: 'Googlebot',
      operator: 'Google',
      verifiedCrawls: 100,
      spoofedAttempts: 40,
      humanReferrals: 40,
      darkAiEstimated: 20,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    },
    {
      engine: 'PerplexityBot',
      operator: 'Perplexity',
      verifiedCrawls: 50,
      spoofedAttempts: 20,
      humanReferrals: 20,
      darkAiEstimated: 10,
      avgStatus: 200,
      attributedRevenueUsd: 0,
    },
  ],
  generatedAt: '2026-12-26T12:00:00.000Z',
});

export const LIVE_REPLAY_PROOF = {
  acceptedEvents: 500,
  verifiedBots: 250,
  spoofedBots: 100,
  humanAiReferrals: 100,
  darkAiCandidates: 50,
  darkAiSampleConfidence: 0.77,
  r2PutBatches: 5,
  rawIpLeaks: 0,
  rejectedEmptyBatchStatus: 400,
  rejectedOversizedPayloadStatus: 413,
  modeLabel: 'Verified 500-Event Replay Baseline',
} as const;

export function serializeJsonLd(entry: Record<string, unknown>): string {
  return JSON.stringify(entry)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}

export function normalizeCanonicalPath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith('//')) {
    return '/';
  }
  const withoutQuery = trimmed.split(/[?#]/)[0] ?? '/';
  if (withoutQuery.includes('..') || withoutQuery.includes('\\')) return '/';
  const withSlash = withoutQuery.startsWith('/') ? withoutQuery : `/${withoutQuery}`;
  return withSlash.replace(/\/{2,}/g, '/');
}

export function safeHttpsUrl(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' ? parsed.toString() : '#';
  } catch {
    return '#';
  }
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const HOME_FAQS: FaqItem[] = [
  {
    question: 'How does AI Traffic Gravity verify AI crawlers without trusting User-Agent strings?',
    answer:
      'Requests are matched at the edge against pre-compiled official operator IPv4/IPv6 CIDR radix trees and optional Ed25519 Web Bot Auth Signature-Agent headers. Requests claiming a crawler token from untrusted IP space are flagged as Spoofed / Unverified UA.',
  },
  {
    question: 'Do the MIT client SDKs store raw visitor IP addresses or cookies?',
    answer:
      'No. The Cloudflare, Next.js, and Node.js SDKs extract only platform-trusted IP headers or socket addresses, hash them in memory with a daily rotating salt via Web Crypto SHA-256, and discard raw IPs immediately.',
  },
  {
    question: 'Can ingestion failures slow down or crash my website?',
    answer:
      'No. All three MIT SDKs are non-blocking, fail-open, wrapped in try/catch, and enforce a strict 500 ms AbortController timeout so upstream errors can never disrupt customer traffic.',
  },
  {
    question: 'What is included in the open-source license versus commercial Enterprise?',
    answer:
      'All packages and SDKs under packages/* and this marketing site are MIT-licensed. The core edge ingestion Worker, control plane API, and dashboard are AGPLv3 with non-crippled Docker self-hosting. Only enterprise SSO/SCIM, white-label CNAME portals, and audit logs live in proprietary ee/.',
  },
];

export const PRICING_TIERS = [
  { name: 'Free', price: '$0', detail: '50K verified events/mo · 1 site' },
  { name: 'Pro', price: '$29', detail: '1M verified events/mo · 5 sites' },
  { name: 'Growth', price: '$99', detail: '10M verified events/mo · 25 sites' },
  { name: 'Agency', price: '$249', detail: '40M verified events/mo · Unlimited sites' },
  { name: 'Enterprise', price: '$999+', detail: 'Custom volume · SSO/SCIM & SLA' },
];

export function getOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'AI Traffic Gravity',
    url: SITE_URL,
    description:
      'Open-source, edge-native AI traffic attribution, verified bot observability, and agentic policy control engine.',
    sameAs: ['https://github.com/aitrafficgravity/ai-traffic-gravity'],
  };
}

export function getSoftwareApplicationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'AI Traffic Gravity',
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Cloudflare Workers, Node.js, Linux',
    url: SITE_URL,
    license: 'https://opensource.org/licenses/MIT',
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: '0',
      highPrice: '999',
      offerCount: '5',
    },
  };
}

export function getFaqJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

export function getBotSeoSnippet(bot: BotRegistryEntry) {
  const robotsTxt = generateRobotsTxt(
    {
      domain: 'example.com',
      rslRatePer1kUsd: 2.5,
      blockSpoofers: true,
      serveMarkdownToRetrieval: false,
      actions: { ...DEFAULT_POLICY_ACTIONS, [bot.id]: bot.defaultPolicy },
    },
    [bot],
  );
  const cloudflareWaf = generateCloudflareWaf(
    {
      domain: 'example.com',
      rslRatePer1kUsd: 2.5,
      blockSpoofers: true,
      serveMarkdownToRetrieval: false,
      actions: { ...DEFAULT_POLICY_ACTIONS, [bot.id]: 'block' },
    },
    [bot],
  );
  const faqs: FaqItem[] = [
    {
      question: `How do I verify ${bot.token} traffic is really from ${bot.operator}?`,
      answer: `Match the platform-trusted client IP against ${bot.operator}'s official JSON feed (${bot.officialFeedUrl})${bot.signatureAgentSupported ? ' or verify its Ed25519 Signature-Agent header.' : '.'}`,
    },
    {
      question: `Should I allow or block ${bot.token} in robots.txt?`,
      answer: `Recommended default policy is "${bot.defaultPolicy}". ${bot.description}`,
    },
  ];
  return {
    bot,
    canonicalUrl: `${SITE_URL}/bots/${bot.id}/`,
    robotsTxt,
    cloudflareWaf,
    faqs,
    jsonLd: getFaqJsonLd(faqs),
  };
}

export function getAllBots(): BotRegistryEntry[] {
  return BOT_REGISTRY;
}
