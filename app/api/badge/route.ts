import { NextRequest, NextResponse } from 'next/server';
import {
  BADGE_SVG_HEADERS,
  BadgeStyleSchema,
  renderVerifiedBotBadgeSvg,
  sanitizeBadgeDomain,
} from '@aitrafficgravity/attribution';

const PREVIEW_BASELINE = {
  verifiedHits: 250,
  verifiedPct: 71.4,
  status: 'verified' as const,
};

export function GET(req: NextRequest) {
  const rawDomain = req.nextUrl.searchParams.get('domain') ?? 'aitrafficgravity.com';
  const domain = sanitizeBadgeDomain(rawDomain);
  if (!domain) {
    return NextResponse.json(
      { error: 'Invalid domain parameter for badge.', code: 'invalid_domain' },
      { status: 400, headers: { 'cache-control': 'no-store' } },
    );
  }

  const rawStyle = req.nextUrl.searchParams.get('style') ?? 'flat';
  const styleParsed = BadgeStyleSchema.safeParse(rawStyle);
  const style = styleParsed.success ? styleParsed.data : 'flat';

  const rendered = renderVerifiedBotBadgeSvg({
    domain,
    verifiedHits: PREVIEW_BASELINE.verifiedHits,
    verifiedPct: PREVIEW_BASELINE.verifiedPct,
    status: PREVIEW_BASELINE.status,
    style,
    label: 'AI Traffic Gravity',
  });

  return new NextResponse(rendered.svg, {
    status: 200,
    headers: BADGE_SVG_HEADERS,
  });
}
