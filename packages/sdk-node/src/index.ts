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

function normalizeHeaders(raw: Record<string, string | string[] | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(raw)) out[k.toLowerCase()] = Array.isArray(v) ? v[0] : v;
  return out;
}

function safeEndpoint(raw?: string): string | null {
  try {
    const u = new URL(raw ?? DEFAULT_ENDPOINT);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    return u.protocol === 'https:' || (u.protocol === 'http:' && local) ? u.toString() : null;
  } catch {
    return null;
  }
}

function scrubReferer(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:'
      ? `${u.origin}${u.pathname}`.slice(0, 1024)
      : undefined;
  } catch {
    return undefined;
  }
}

function clampInt(val: number | undefined, fallback: number, min: number, max: number): number {
  return Number.isFinite(val) ? Math.min(max, Math.max(min, Math.round(val as number))) : fallback;
}

/**
 * Non-blocking, fail-open Node.js HTTP / Express / Fastify telemetry sender.
 * Prefers platform-trusted edge headers, then non-empty socket remoteAddress,
 * scrubs referer queries, and sends daily-salted SHA-256 hashes (<= 500 ms).
 */
export async function sendNodeTelemetry(
  config: NodeSdkConfig,
  req: NodeIncomingMessageLike,
  options: NodeTrackOptions = {},
): Promise<{ sent: boolean; status?: number }> {
  const apiKey = config.apiKey.trim();
  const salt = config.dailyIpSalt.trim();
  const endpoint = safeEndpoint(config.endpoint);
  if (!apiKey || !salt || !endpoint || /[\r\n\0]/.test(apiKey)) return { sent: false };

  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const headers = normalizeHeaders(req.headers);
    const trustedIp = getTrustedClientIp(headers) ?? (req.socket?.remoteAddress?.trim() || null);
    const ipHashDaily = await hashClientIpDaily(trustedIp ?? 'untrusted-socket', salt);
    const parsedUrl = new URL(req.url ?? '/', 'https://localhost');
    const method = (req.method ?? 'GET').toUpperCase();
    const utmSource = parsedUrl.searchParams.get('utm_source')?.trim().slice(0, 128) || undefined;
    const parsed = IngestBatchSchema.safeParse({
      siteId: config.siteId,
      events: [{
        ts: new Date().toISOString(),
        path: (parsedUrl.pathname || '/').slice(0, 2048),
        method: method === 'HEAD' || method === 'POST' ? method : 'GET',
        status: clampInt(options.status, 200, 100, 599),
        userAgent: (headers['user-agent'] ?? '').slice(0, 512),
        referer: scrubReferer(headers['referer']),
        ipHashDaily,
        signatureAgent: headers['signature-agent']?.slice(0, 512) || undefined,
        utmSource,
        latencyMs: Number.isFinite(options.latencyMs) ? Math.max(0, Math.min(120_000, options.latencyMs!)) : 0,
        bytes: clampInt(options.bytes, 0, 0, 1_000_000_000),
        samplingWeight: clampInt(options.samplingWeight, 1, 1, 1000),
      }],
    });
    if (!parsed.success) return { sent: false };

    const rawTimeout = Number.isFinite(config.timeoutMs) ? (config.timeoutMs as number) : INGEST_TIMEOUT_MS;
    const timeoutMs = Math.min(INGEST_TIMEOUT_MS, Math.max(10, rawTimeout));
    controller = new AbortController();
    timer = setTimeout(() => controller?.abort(), timeoutMs);
    const response = await (config.fetchImpl ?? fetch)(endpoint, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify(parsed.data),
      signal: controller.signal,
    });
    void response.body?.cancel?.().catch(() => undefined);
    return { sent: response.ok, status: response.status };
  } catch {
    return { sent: false };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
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
