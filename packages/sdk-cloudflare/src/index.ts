import { IngestBatchSchema } from '@aitrafficgravity/shared-types';
import { getTrustedClientIp, hashClientIpDaily } from '@aitrafficgravity/verifier';

export const INGEST_TIMEOUT_MS = 500;
const DEFAULT_ENDPOINT = 'https://ingest.aitrafficgravity.com/v1/ingest';

export interface CloudflareSdkConfig {
  apiKey: string;
  dailyIpSalt: string;
  siteId?: string;
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface CloudflareExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface CloudflareTrackInput {
  request: Request;
  status: number;
  latencyMs?: number;
  bytes?: number;
  samplingWeight?: number;
}

function normalizeMethod(method: string): 'GET' | 'HEAD' | 'POST' {
  const upper = method.toUpperCase();
  if (upper === 'HEAD' || upper === 'POST') return upper;
  return 'GET';
}

function readUtmSource(url: URL): string | undefined {
  const raw = url.searchParams.get('utm_source')?.trim();
  return raw ? raw.slice(0, 128) : undefined;
}

/**
 * Non-blocking, fail-open Cloudflare Worker telemetry sender.
 * Never reads raw X-Forwarded-For, never sends raw client IPs,
 * and aborts cleanly after <= 500 ms so customer traffic is unaffected.
 */
export async function sendCloudflareTelemetry(
  config: CloudflareSdkConfig,
  input: CloudflareTrackInput,
): Promise<{ sent: boolean; status?: number }> {
  if (!config.apiKey.trim() || !config.dailyIpSalt.trim()) {
    return { sent: false };
  }

  const timeoutMs = Math.min(INGEST_TIMEOUT_MS, Math.max(10, config.timeoutMs ?? INGEST_TIMEOUT_MS));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = new URL(input.request.url);
    const trustedIp = getTrustedClientIp(input.request.headers);
    const ipHashDaily = await hashClientIpDaily(trustedIp ?? 'untrusted-edge', config.dailyIpSalt);

    const parsed = IngestBatchSchema.safeParse({
      siteId: config.siteId,
      events: [
        {
          ts: new Date().toISOString(),
          path: (url.pathname || '/').slice(0, 2048),
          method: normalizeMethod(input.request.method),
          status: Math.min(599, Math.max(100, Math.round(input.status))),
          userAgent: (input.request.headers.get('user-agent') ?? '').slice(0, 512),
          referer: input.request.headers.get('referer')?.slice(0, 1024) || undefined,
          ipHashDaily,
          signatureAgent: input.request.headers.get('signature-agent')?.slice(0, 512) || undefined,
          utmSource: readUtmSource(url),
          latencyMs: Math.max(0, Math.min(120_000, input.latencyMs ?? 0)),
          bytes: Math.max(0, Math.round(input.bytes ?? 0)),
          samplingWeight: Math.max(1, Math.min(1000, Math.round(input.samplingWeight ?? 1))),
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

export function trackCloudflareRequest(
  ctx: CloudflareExecutionContext,
  config: CloudflareSdkConfig,
  input: CloudflareTrackInput,
): void {
  try {
    ctx.waitUntil(sendCloudflareTelemetry(config, input));
  } catch {
    // Fail-open: never disrupt the customer's Worker response
  }
}
