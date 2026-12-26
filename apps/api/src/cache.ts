/**
 * Web-standard Upstash Redis REST client for Cloudflare Workers & Node 20+.
 * Zero Node TCP sockets required.
 */
export interface UpstashConfig {
  restUrl: string;
  restToken: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_DASHBOARD_CACHE_TTL_SEC = 300;
const MAX_UPSTASH_RESPONSE_BYTES = 1024 * 1024;
const TEXT_DECODER = new TextDecoder('utf-8', { fatal: false });

function encodeKeySegment(label: string, value: string): string {
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    throw new Error(`Cache key segment "${label}" must be non-empty.`);
  }
  return encodeURIComponent(normalized);
}

export function buildDashboardCacheKey(input: {
  orgId: string;
  siteId: string;
  range: string;
  queryTag?: string;
}): string {
  const orgSeg = encodeKeySegment('orgId', input.orgId);
  const siteSeg = encodeKeySegment('siteId', input.siteId);
  const rangeSeg = encodeKeySegment('range', input.range);
  const tag = input.queryTag ? `:${encodeKeySegment('queryTag', input.queryTag)}` : '';
  return `atg:dash:${orgSeg}:${siteSeg}:${rangeSeg}${tag}`;
}

export interface RedisCommandClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<unknown>;
}

async function readBoundedResponseText(res: Response, maxBytes: number): Promise<string> {
  const declared = res.headers.get('content-length');
  if (declared) {
    const parsedLen = Number(declared);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      throw new Error(`Upstash REST response exceeds ${maxBytes} byte cap.`);
    }
  }
  const reader = res.body?.getReader();
  if (!reader) return '';

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`Upstash REST response exceeds ${maxBytes} byte cap.`);
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return TEXT_DECODER.decode(combined);
}

export function createUpstashRestClient(config: UpstashConfig): RedisCommandClient {
  const baseUrl = config.restUrl.replace(/\/+$/, '');
  const fetchImpl = config.fetchImpl ?? fetch;
  const timeoutMs = Number.isFinite(config.timeoutMs) && (config.timeoutMs ?? 0) > 0
    ? Math.min(config.timeoutMs!, 5000)
    : 1000;

  async function command(args: Array<string | number>): Promise<unknown> {
    const res = await fetchImpl(baseUrl, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        authorization: `Bearer ${config.restToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) {
      throw new Error(`Upstash REST error HTTP ${res.status}`);
    }
    const bodyText = await readBoundedResponseText(res, MAX_UPSTASH_RESPONSE_BYTES);
    const payload = JSON.parse(bodyText) as { result?: unknown; error?: string };
    if (payload.error) {
      throw new Error(`Upstash command error: ${payload.error}`);
    }
    return payload.result;
  }

  return {
    async get(key: string) {
      const result = await command(['GET', key]);
      return typeof result === 'string' ? result : null;
    },
    async set(key: string, value: string, ttlSeconds: number) {
      const safeTtl = Number.isFinite(ttlSeconds)
        ? Math.max(1, Math.floor(ttlSeconds))
        : DEFAULT_DASHBOARD_CACHE_TTL_SEC;
      await command(['SET', key, value, 'EX', safeTtl]);
    },
    async eval(script: string, keys: string[], args: Array<string | number>) {
      return command(['EVAL', script, keys.length, ...keys, ...args]);
    },
  };
}

/**
 * Caches WAE SQL dashboard responses for 300s by default scoped to orgId + siteId.
 * Falls back cleanly to running `loader()` if Redis is transiently unreachable.
 */
export async function getOrSetDashboardCache<T>(
  client: RedisCommandClient | null,
  key: string,
  loader: () => Promise<T>,
  ttlSeconds: number = DEFAULT_DASHBOARD_CACHE_TTL_SEC,
): Promise<{ data: T; cacheHit: boolean }> {
  if (client) {
    try {
      const cached = await client.get(key);
      if (cached !== null) {
        return { data: JSON.parse(cached) as T, cacheHit: true };
      }
    } catch {
      // Cache read outage should never fail dashboard requests
    }
  }

  const data = await loader();
  if (client) {
    try {
      await client.set(key, JSON.stringify(data), ttlSeconds);
    } catch {
      // Ignore cache write outage
    }
  }
  return { data, cacheHit: false };
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: string;
  failOpen?: boolean;
}

const TOKEN_BUCKET_LUA = `
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local refillPerMs = tonumber(ARGV[2])
local nowMs = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local ttlSec = tonumber(ARGV[5])

local data = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1])
local lastTs = tonumber(data[2])
if tokens == nil or lastTs == nil then
  tokens = capacity
  lastTs = nowMs
end

local nextTs = math.max(lastTs, nowMs)
local elapsed = nextTs - lastTs
tokens = math.min(capacity, tokens + (elapsed * refillPerMs))

local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end

redis.call('HSET', key, 'tokens', tokens, 'ts', nextTs)
redis.call('EXPIRE', key, ttlSec)
local msToFull = (capacity - tokens) / refillPerMs
return { allowed, math.floor(tokens), math.ceil(nextTs + msToFull) }
`;

/**
 * Per-ingestion-key token-bucket rate limiter backed by Upstash Redis EVAL.
 * Gracefully fails open on transient cache timeouts so telemetry never drops unnecessarily.
 */
export async function checkRateLimitTokenBucket(
  client: RedisCommandClient | null,
  input: {
    keyHashHex: string;
    capacity: number;
    refillPerSecond: number;
    cost?: number;
    nowMs?: number;
  },
): Promise<RateLimitResult> {
  const nowMs =
    typeof input.nowMs === 'number' && Number.isFinite(input.nowMs) && input.nowMs > 0
      ? Math.floor(input.nowMs)
      : Date.now();
  const capacity =
    typeof input.capacity === 'number' && Number.isFinite(input.capacity)
      ? Math.max(1, Math.floor(input.capacity))
      : 1;
  const refillPerSecond =
    typeof input.refillPerSecond === 'number' &&
    Number.isFinite(input.refillPerSecond) &&
    input.refillPerSecond > 0
      ? input.refillPerSecond
      : 0.1;
  const refillPerMs = Math.max(0.0001, refillPerSecond / 1000);
  const cost =
    typeof input.cost === 'number' && Number.isFinite(input.cost)
      ? Math.max(1, Math.floor(input.cost))
      : 1;
  const ttlSec = Math.max(60, Math.ceil((capacity / refillPerSecond) * 2));

  if (!client) {
    return {
      allowed: true,
      remaining: capacity,
      resetAt: new Date(nowMs + ttlSec * 1000).toISOString(),
      failOpen: true,
    };
  }

  const normalizedKey = /^[0-9a-f]{64}$/i.test(input.keyHashHex)
    ? input.keyHashHex.toLowerCase()
    : encodeKeySegment('keyHashHex', input.keyHashHex);

  try {
    const raw = await client.eval(
      TOKEN_BUCKET_LUA,
      [`atg:rl:${normalizedKey}`],
      [capacity, refillPerMs, nowMs, cost, ttlSec],
    );
    if (!Array.isArray(raw) || raw.length < 3) {
      throw new Error('Unexpected Redis EVAL token-bucket result');
    }
    const resetMs = Number(raw[2]);
    return {
      allowed: Number(raw[0]) === 1,
      remaining: Math.max(0, Number(raw[1])),
      resetAt: new Date(Number.isFinite(resetMs) ? resetMs : nowMs + ttlSec * 1000).toISOString(),
    };
  } catch {
    return {
      allowed: true,
      remaining: capacity,
      resetAt: new Date(nowMs + ttlSec * 1000).toISOString(),
      failOpen: true,
    };
  }
}
