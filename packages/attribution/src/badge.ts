import { z } from 'zod';

export const BadgeStyleSchema = z.enum(['flat', 'outline']);
export type BadgeStyle = z.infer<typeof BadgeStyleSchema>;

export const BadgeStatusSchema = z.enum(['verified', 'monitoring', 'unverified']);
export type BadgeStatus = z.infer<typeof BadgeStatusSchema>;

const DNS_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const IPV4_LITERAL_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

export function isValidBadgeDomain(raw: string): boolean {
  const lowered = raw.trim().toLowerCase();
  if (!lowered || lowered.length > 253) return false;
  if (IPV4_LITERAL_RE.test(lowered)) return false;
  const labels = lowered.split('.');
  if (labels.length < 2) return false;
  for (const label of labels) {
    if (!DNS_LABEL_RE.test(label)) return false;
  }
  return true;
}

export const BadgeInputSchema = z.object({
  domain: z
    .string()
    .trim()
    .min(1)
    .max(253)
    .refine(isValidBadgeDomain, 'Domain must be a valid public DNS hostname.'),
  verifiedHits: z.number().finite().int().min(0).max(1_000_000_000),
  verifiedPct: z.number().finite().min(0).max(100),
  status: BadgeStatusSchema.default('verified'),
  style: BadgeStyleSchema.default('flat'),
  label: z.string().trim().min(1).max(32).default('AI Traffic Gravity'),
});
export type BadgeInput = z.infer<typeof BadgeInputSchema>;

/**
 * Escapes XML special characters and removes ASCII control characters so untrusted
 * values can never break out of SVG text nodes or attributes.
 */
export function escapeXml(raw: string): string {
  const cleaned = raw.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  const n = Math.floor(count);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

export function computeBadgeTier(verifiedHits: number, verifiedPct: number): string {
  if (verifiedHits >= 100_000 && verifiedPct >= 80) return 'Platinum';
  if (verifiedHits >= 10_000 && verifiedPct >= 70) return 'Gold';
  if (verifiedHits >= 1_000 && verifiedPct >= 60) return 'Silver';
  if (verifiedHits >= 100) return 'Verified';
  return 'Active';
}

export function sanitizeBadgeDomain(raw: string): string | null {
  const cleaned = raw.trim().toLowerCase().replace(/\.svg$/i, '');
  if (!isValidBadgeDomain(cleaned)) return null;
  return cleaned;
}

export function safeBadgeOrigin(raw: string, fallback = 'https://aitrafficgravity.com'): string {
  try {
    const parsed = new URL(raw.trim());
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '[::1]');
    if (parsed.protocol !== 'https:' && !isLocalHttp) return fallback;
    if (parsed.username || parsed.password) return fallback;
    return parsed.origin;
  } catch {
    return fallback;
  }
}

export const BADGE_SVG_HEADERS: Record<string, string> = {
  'content-type': 'image/svg+xml; charset=utf-8',
  'cache-control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=600',
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; img-src 'none'; style-src 'unsafe-inline'",
};

/**
 * Pure, dependency-free SVG renderer with zero inline scripts, zero foreignObject,
 * zero external fetches, and strict XML escaping.
 */
export function renderVerifiedBotBadgeSvg(rawInput: BadgeInput): {
  svg: string;
  width: number;
  height: number;
  tier: string;
} {
  const input = BadgeInputSchema.parse(rawInput);
  const tier = computeBadgeTier(input.verifiedHits, input.verifiedPct);
  const formattedHits = formatCompactCount(input.verifiedHits);
  const rightText =
    input.status === 'verified'
      ? `${formattedHits} verified · ${input.verifiedPct.toFixed(0)}%`
      : input.status === 'monitoring'
        ? `${formattedHits} monitored`
        : 'unverified';

  const leftText = input.label;
  const escapedLeft = escapeXml(leftText);
  const escapedRight = escapeXml(rightText);
  const escapedTitle = escapeXml(`${leftText}: ${input.domain} — ${rightText} (${tier})`);

  const leftWidth = Math.max(108, Math.round(leftText.length * 6.4 + 28));
  const rightWidth = Math.max(96, Math.round(rightText.length * 6.2 + 22));
  const width = leftWidth + rightWidth;
  const height = 24;

  const isOutline = input.style === 'outline';
  const dotColor =
    input.status === 'verified'
      ? '#059669'
      : input.status === 'monitoring'
        ? '#D97706'
        : '#DC2626';

  const leftBg = isOutline ? '#FFFFFF' : '#0F172A';
  const leftInk = isOutline ? '#0F172A' : '#FFFFFF';
  const rightBg = isOutline ? '#F8FAFC' : '#FFFFFF';
  const rightInk = '#0F172A';
  const borderColor = '#E2E8F0';
  const dividerColor = isOutline ? '#E2E8F0' : '#0F172A';

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapedTitle}">`,
    `<title>${escapedTitle}</title>`,
    `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="6" fill="${rightBg}" stroke="${borderColor}"/>`,
    `<path d="M6,0.5 H${leftWidth} V${height - 0.5} H6 A5.5,5.5 0 0 1 0.5,${height - 6} V6 A5.5,5.5 0 0 1 6,0.5 Z" fill="${leftBg}"/>`,
    `<line x1="${leftWidth}" y1="0.5" x2="${leftWidth}" y2="${height - 0.5}" stroke="${dividerColor}"/>`,
    `<circle cx="13" cy="12" r="3.5" fill="${dotColor}"/>`,
    `<text x="23" y="15.5" fill="${leftInk}" font-family="Inter,system-ui,-apple-system,sans-serif" font-size="11" font-weight="600">${escapedLeft}</text>`,
    `<text x="${leftWidth + rightWidth / 2}" y="15.5" text-anchor="middle" fill="${rightInk}" font-family="JetBrains Mono,ui-monospace,SFMono-Regular,monospace" font-size="10.5" font-weight="600">${escapedRight}</text>`,
    `</svg>`,
  ].join('');

  return { svg, width, height, tier };
}
