import { IngestBatchSchema } from '@aitrafficgravity/shared-types';
import { getTrustedClientIp, hashClientIpDaily } from '@aitrafficgravity/verifier';

export const INGEST_TIMEOUT_MS = 500;
const DEFAULT_ENDPOINT = 'https://ingest.aitrafficgravity.com/v1/ingest';

export interface NodeSdkConfig {
  apiKey: string;
  dailyIpSalt: string;
  siteId?: string;
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface NodeIncomingMessageLike {
  url?: string;
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string | undefined };
}

export interface NodeTrackOptions {
  status?: number;
  latencyMs?: number;
  bytes?: number;
  samplingWeight?: number;
}

function normalizeHeaders(
  raw: Record<string, string | string[] | undefined>,
): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  }
  return out;
}

function normalizeMethod(method: string | undefined): 'GET' | 'HEAD' | 'POST' {
  const upper = (method ?? 'GET').toUpperCase();
  if (upper === 'HEAD' || upper === 'POST') return upper;
  return 'GET';
}

/**
 * Non-blocking, fail-open Node.js HTTP / Express / Fastify telemetry sender.
 * Prefers platform-trusted edge headers, then socket remoteAddress — never raw
 * forwarded chains — and sends only daily-salted SHA-256 IP hashes (<= 500 ms timeout).
 */
export async function sendNodeTelemetry(
  config: NodeSdkConfig,
  req: NodeIncomingMessageLike,
  options: NodeTrackOptions = {},
): Promise<{ sent: boolean; status?: number }> {
  if (!config.apiKey.trim() || !config.dailyIpSalt.trim()) {
    return { sent: false };
  }

  const timeoutMs = Math.min(INGEST_TIMEOUT_MS, Math.max(10, config.timeoutMs ?? INGEST_TIMEOUT_MS));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = normalizeHeaders(req.headers);
    const trustedIp = getTrustedClientIp(headers) ?? req.socket?.remoteAddress?.trim() ?? null;
    const ipHashDaily = await hashClientIpDaily(trustedIp ?? 'untrusted-socket', config.dailyIpSalt);
    const parsedUrl = new URL(req.url ?? '/', 'https://localhost');
    const utmSource = parsedUrl.searchParams.get('utm_source')?.trim().slice(0, 128) || undefined;

    const parsed = IngestBatchSchema.safeParse({
      siteId: config.siteId,
      events: [
        {
          ts: new Date().toISOString(),
          path: (parsedUrl.pathname || '/').slice(0, 2048),
          method: normalizeMethod(req.method),
          status: Math.min(599, Math.max(100, Math.round(options.status ?? 200))),
          userAgent: (headers['user-agent'] ?? '').slice(0, 512),
          referer: headers['referer']?.slice(0, 1024) || undefined,
          ipHashDaily,
          signatureAgent: headers['signature-agent']?.slice(0, 512) || undefined,
          utmSource,
          latencyMs: Math.max(0, Math.min(120_000, options.latencyMs ?? 0)),
          bytes: Math.max(0, Math.round(options.bytes ?? 0)),
          samplingWeight: Math.max(1, Math.min(1000, Math.round(options.samplingWeight ?? 1))),
        },
      ],
    });
    if (!parsed.success) return { sent: false };

    const fetchFn = config.fetchImpl ?? fetch;
    const response = await fetchFn(config.endpoint ?? DEFAULT_ENDPOINT, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': config.apiKey,
      },
      body: JSON.stringify(parsed.data),
      signal: controller.signal,
    });
    return { sent: response.ok, status: response.status };
  } catch {
    return { sent: false };
  } finally {
    clearTimeout(timer);
  }
}

export function trackNodeRequest(
  config: NodeSdkConfig,
  req: NodeIncomingMessageLike,
  options: NodeTrackOptions = {},
): void {
  try {
    void sendNodeTelemetry(config, req, options).catch(() => undefined);
  } catch {
    // Fail-open: never disrupt the customer's Node.js HTTP server
  }
}
