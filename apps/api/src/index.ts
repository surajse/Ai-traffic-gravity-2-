import { Hono } from 'hono';
import { z } from 'zod';
import { runPublicAudit, type PublicAuditDeps } from './audit';
import {
  getSessionOrgContext,
  type SessionOrgContext,
  type SessionResolver,
} from './auth';
import {
  BADGE_SVG_HEADERS,
  BadgeStyleSchema,
  renderVerifiedBotBadgeSvg,
  sanitizeBadgeDomain,
} from '@aitrafficgravity/attribution';
import { processPolarWebhook } from './billing/polar';
import type { BillingWebhookStore } from './billing/types';
import {
  processRevenueWebhook,
  RevenueProviderIdSchema,
  type RevenueProviderId,
  type RevenueWebhookStore,
} from './revenue';

export * from './audit';
export * from './auth';
export * from './cache';
export * from './billing/types';
export * from './billing/polar';
export * from './revenue';
export * from './db/schema';
export * from './db/tenant-repo';

export const MAX_REQUEST_BYTES = 4096;
export const MAX_WEBHOOK_BYTES = 64 * 1024;
const TEXT_DECODER = new TextDecoder('utf-8', { fatal: true });

const PublicAuditRequestSchema = z.object({
  url: z.string().min(1).max(2048),
});

async function readBoundedBodyText(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413; error: string }> {
  const declared = request.headers.get('content-length');
  if (declared) {
    const parsedLen = Number(declared);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, error: `Request exceeds ${maxBytes} byte cap.` };
    }
  }
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 400, error: 'Missing request body.' };

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { ok: false, status: 413, error: `Request exceeds ${maxBytes} byte cap.` };
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { ok: true, text: TEXT_DECODER.decode(combined) };
  } catch {
    return { ok: false, status: 400, error: 'Request body must be valid UTF-8.' };
  }
}

export interface BadgeMetricsSnapshot {
  verifiedHits: number;
  verifiedPct: number;
  status: 'verified' | 'monitoring' | 'unverified';
}

export interface ApiAppOptions extends PublicAuditDeps {
  polarWebhookSecret?: string;
  billingStore?: BillingWebhookStore;
  revenueWebhookSecrets?: Partial<Record<RevenueProviderId, string>>;
  revenueStore?: RevenueWebhookStore;
  resolveBadgeMetrics?: (domain: string) => Promise<BadgeMetricsSnapshot | null>;
  resolveSession?: SessionResolver;
  allowedOrigins?: readonly string[];
}

export function createApiApp(options: ApiAppOptions = {}) {
  const app = new Hono<{ Variables: { sessionOrg: SessionOrgContext } }>();

  app.get('/health', (c) => c.json({ ok: true, service: 'api' }));

  app.post('/v1/public/audit', async (c) => {
    const rawBody = await readBoundedBodyText(c.req.raw, MAX_REQUEST_BYTES);
    if (!rawBody.ok) {
      return c.json(
        { error: rawBody.error, code: rawBody.status === 413 ? 'payload_too_large' : 'invalid_json' },
        rawBody.status,
      );
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody.text);
    } catch {
      return c.json({ error: 'Request body must be valid JSON.', code: 'invalid_json' }, 400);
    }

    const parsed = PublicAuditRequestSchema.safeParse(json);
    if (!parsed.success) {
      return c.json(
        { error: 'Provide a JSON body with a valid public HTTPS url string.', code: 'validation_error' },
        400,
      );
    }

    const outcome = await runPublicAudit(parsed.data.url, options);
    if (!outcome.ok) {
      return c.json({ error: outcome.error, code: outcome.code }, outcome.status);
    }

    return c.json(outcome.result, 200, { 'cache-control': 'no-store' });
  });

  app.post('/v1/webhooks/polar', async (c) => {
    if (!options.polarWebhookSecret?.trim() || !options.billingStore) {
      return c.json(
        { error: 'Polar webhook processing is not configured.', code: 'server_misconfigured' },
        500,
      );
    }

    const rawBody = await readBoundedBodyText(c.req.raw, MAX_WEBHOOK_BYTES);
    if (!rawBody.ok) {
      return c.json(
        { error: rawBody.error, code: rawBody.status === 413 ? 'payload_too_large' : 'invalid_body' },
        rawBody.status,
      );
    }

    const outcome = await processPolarWebhook({
      rawBody: rawBody.text,
      headers: c.req.raw.headers,
      webhookSecret: options.polarWebhookSecret,
      store: options.billingStore,
    });
    return c.json(outcome.body, outcome.status);
  });

  app.post('/v1/webhooks/revenue/:provider', async (c) => {
    const parsedProvider = RevenueProviderIdSchema.safeParse(c.req.param('provider'));
    if (!parsedProvider.success) {
      return c.json(
        { error: 'Unsupported revenue webhook provider.', code: 'unsupported_provider' },
        400,
      );
    }
    const providerId = parsedProvider.data;
    const secret = options.revenueWebhookSecrets?.[providerId]?.trim() ?? '';
    if (!secret || !options.revenueStore) {
      return c.json(
        { error: 'Revenue webhook processing is not configured.', code: 'server_misconfigured' },
        500,
      );
    }

    const rawBody = await readBoundedBodyText(c.req.raw, MAX_WEBHOOK_BYTES);
    if (!rawBody.ok) {
      return c.json(
        { error: rawBody.error, code: rawBody.status === 413 ? 'payload_too_large' : 'invalid_body' },
        rawBody.status,
      );
    }

    const outcome = await processRevenueWebhook({
      providerId,
      rawBody: rawBody.text,
      headers: c.req.raw.headers,
      webhookSecret: secret,
      store: options.revenueStore,
    });
    return c.json(outcome.body, outcome.status);
  });

  app.get('/v1/public/badge/:siteId', async (c) => {
    const domain = sanitizeBadgeDomain(c.req.param('siteId') ?? '');
    if (!domain) {
      return c.json({ error: 'Invalid badge site identifier.', code: 'invalid_site' }, 400);
    }

    const rawStyle = c.req.query('style');
    let style: 'flat' | 'outline' = 'flat';
    if (rawStyle !== undefined) {
      const styleParsed = BadgeStyleSchema.safeParse(rawStyle);
      if (!styleParsed.success) {
        return c.json({ error: 'Invalid badge style.', code: 'invalid_style' }, 400);
      }
      style = styleParsed.data;
    }

    const resolved = options.resolveBadgeMetrics
      ? await options.resolveBadgeMetrics(domain)
      : null;

    const badge = renderVerifiedBotBadgeSvg({
      domain,
      verifiedHits: resolved?.verifiedHits ?? 0,
      verifiedPct: resolved?.verifiedPct ?? 0,
      status: resolved?.status ?? 'monitoring',
      style,
      label: 'AI Traffic Gravity',
    });

    return c.body(badge.svg, 200, BADGE_SVG_HEADERS);
  });

  const sessionResolver: SessionResolver = options.resolveSession ?? (async () => null);
  app.use(
    '/v1/control/*',
    getSessionOrgContext({
      resolveSession: sessionResolver,
      allowedOrigins: options.allowedOrigins ?? [],
    }),
  );
  app.get('/v1/control/session', (c) => {
    const sessionOrg = c.get('sessionOrg');
    return c.json(sessionOrg, 200, { 'cache-control': 'no-store' });
  });

  return app;
}

const defaultApp = createApiApp();

export default defaultApp;
