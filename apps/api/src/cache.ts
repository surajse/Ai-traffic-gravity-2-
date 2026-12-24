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

export function buildDashboardCacheKey(input: {
  orgId: string;
  siteId: string;
  range: string;
  queryTag?: string;
}): string {
  const safe = (v: string) => v.trim().toLowerCase().replace(/[^a-z0-9_:-]/g, '_');
  const tag = input.queryTag ? `:${safe(input.queryTag)}` : '';
  return `atg:dash:${safe(input.orgId)}:${safe(input.siteId)}:${safe(input.range)}${tag}`;
}

export interface RedisCommandClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<unknown>;
}

export function createUpstashRestClient(config: UpstashConfig): RedisCommandClient {
  const baseUrl = config.restUrl.replace(/\/+$/, '');
  const fetchImpl = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? 1000;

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
    const payload = (await res.json()) as { result?: unknown; error?: string };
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
      const safeTtl = Math.max(1, Math.floor(ttlSeconds));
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

local elapsed = math.max(0, nowMs - lastTs)
tokens = math.min(capacity, tokens + (elapsed * refillPerMs))

local allowed = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
end

redis.call('HMSET', key, 'tokens', tokens, 'ts', nowMs)
redis.call('EXPIRE', key, ttlSec)
local msToFull = (capacity - tokens) / refillPerMs
return { allowed, math.floor(tokens), math.ceil(nowMs + msToFull) }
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
  const nowMs = input.nowMs ?? Date.now();
  const capacity = Math.max(1, Math.floor(input.capacity));
  const refillPerMs = Math.max(0.0001, input.refillPerSecond / 1000);
  const cost = Math.max(1, Math.floor(input.cost ?? 1));
  const ttlSec = Math.max(60, Math.ceil((capacity / input.refillPerSecond) * 2));

  if (!client) {
    return {
      allowed: true,
      remaining: capacity,
      resetAt: new Date(nowMs + ttlSec * 1000).toISOString(),
      failOpen: true,
    };
  }

  try {
    const raw = await client.eval(
      TOKEN_BUCKET_LUA,
      [`atg:rl:${input.keyHashHex.slice(0, 32).toLowerCase()}`],
      [capacity, refillPerMs, nowMs, cost, ttlSec],
    );
    if (!Array.isArray(raw) || raw.length < 3) {
      throw new Error('Unexpected Redis EVAL token-bucket result');
    }
    return {
      allowed: Number(raw[0]) === 1,
      remaining: Math.max(0, Number(raw[1])),
      resetAt: new Date(Number(raw[2])).toISOString(),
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
