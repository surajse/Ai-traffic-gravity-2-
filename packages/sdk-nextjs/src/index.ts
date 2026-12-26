import { IngestBatchSchema } from '@aitrafficgravity/shared-types';
import { getTrustedClientIp, hashClientIpDaily } from '@aitrafficgravity/verifier';

export const INGEST_TIMEOUT_MS = 500;
const DEFAULT_ENDPOINT = 'https://ingest.aitrafficgravity.com/v1/ingest';

export interface NextjsSdkConfig {
  apiKey: string;
  dailyIpSalt: string;
  siteId?: string;
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  waitUntil?: (promise: Promise<unknown>) => void;
}

export interface NextjsRequestLike {
  url: string;
  method: string;
  headers: Headers;
}

export interface NextjsTrackOptions {
  status?: number;
  latencyMs?: number;
  bytes?: number;
  samplingWeight?: number;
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

function scrubReferer(raw: string | null): string | undefined {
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
 * Non-blocking, fail-open Next.js Middleware / App Router telemetry sender.
 * Reads only platform-trusted edge headers via getTrustedClientIp(), scrubs
 * referer queries, hashes with Web Crypto SHA-256 + daily salt, and aborts <= 500 ms.
 */
export async function sendNextjsTelemetry(
  config: NextjsSdkConfig,
  request: NextjsRequestLike,
  options: NextjsTrackOptions = {},
): Promise<{ sent: boolean; status?: number }> {
  const apiKey = config.apiKey.trim();
  const salt = config.dailyIpSalt.trim();
  const endpoint = safeEndpoint(config.endpoint);
  if (!apiKey || !salt || !endpoint || /[\r\n\0]/.test(apiKey)) return { sent: false };

  let controller: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const url = new URL(request.url, 'https://localhost');
    const trustedIp = getTrustedClientIp(request.headers);
    const ipHashDaily = await hashClientIpDaily(trustedIp ?? 'untrusted-edge', salt);
    const method = request.method.toUpperCase();
    const utmSource = url.searchParams.get('utm_source')?.trim().slice(0, 128) || undefined;
    const parsed = IngestBatchSchema.safeParse({
      siteId: config.siteId,
      events: [{
        ts: new Date().toISOString(),
        path: (url.pathname || '/').slice(0, 2048),
        method: method === 'HEAD' || method === 'POST' ? method : 'GET',
        status: clampInt(options.status, 200, 100, 599),
        userAgent: (request.headers.get('user-agent') ?? '').slice(0, 512),
        referer: scrubReferer(request.headers.get('referer')),
        ipHashDaily,
        signatureAgent: request.headers.get('signature-agent')?.slice(0, 512) || undefined,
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

export function trackNextjsRequest(
  config: NextjsSdkConfig,
  request: NextjsRequestLike,
  options: NextjsTrackOptions = {},
): void {
  try {
    const task = sendNextjsTelemetry(config, request, options).catch(() => ({ sent: false }));
    if (typeof config.waitUntil === 'function') {
      config.waitUntil(task);
    } else {
      void task;
    }
  } catch {
    // Fail-open: never crash Next.js middleware or Server Components
  }
}
