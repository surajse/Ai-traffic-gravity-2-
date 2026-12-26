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

function normalizeMethod(method: string): 'GET' | 'HEAD' | 'POST' {
  const upper = method.toUpperCase();
  if (upper === 'HEAD' || upper === 'POST') return upper;
  return 'GET';
}

/**
 * Non-blocking, fail-open Next.js Middleware / App Router telemetry sender.
 * Reads only platform-trusted edge headers via getTrustedClientIp(), hashes
 * with Web Crypto SHA-256 + daily salt, and aborts after <= 500 ms.
 */
export async function sendNextjsTelemetry(
  config: NextjsSdkConfig,
  request: NextjsRequestLike,
  options: NextjsTrackOptions = {},
): Promise<{ sent: boolean; status?: number }> {
  if (!config.apiKey.trim() || !config.dailyIpSalt.trim()) {
    return { sent: false };
  }

  const timeoutMs = Math.min(INGEST_TIMEOUT_MS, Math.max(10, config.timeoutMs ?? INGEST_TIMEOUT_MS));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = new URL(request.url, 'https://localhost');
    const trustedIp = getTrustedClientIp(request.headers);
    const ipHashDaily = await hashClientIpDaily(trustedIp ?? 'untrusted-edge', config.dailyIpSalt);
    const utmSource = url.searchParams.get('utm_source')?.trim().slice(0, 128) || undefined;

    const parsed = IngestBatchSchema.safeParse({
      siteId: config.siteId,
      events: [
        {
          ts: new Date().toISOString(),
          path: (url.pathname || '/').slice(0, 2048),
          method: normalizeMethod(request.method),
          status: Math.min(599, Math.max(100, Math.round(options.status ?? 200))),
          userAgent: (request.headers.get('user-agent') ?? '').slice(0, 512),
          referer: request.headers.get('referer')?.slice(0, 1024) || undefined,
          ipHashDaily,
          signatureAgent: request.headers.get('signature-agent')?.slice(0, 512) || undefined,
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

export function trackNextjsRequest(
  config: NextjsSdkConfig,
  request: NextjsRequestLike,
  options: NextjsTrackOptions = {},
): void {
  try {
    const task = sendNextjsTelemetry(config, request, options);
    if (typeof config.waitUntil === 'function') {
      config.waitUntil(task);
    } else {
      void task.catch(() => undefined);
    }
  } catch {
    // Fail-open: never crash Next.js middleware or Server Components
  }
}
