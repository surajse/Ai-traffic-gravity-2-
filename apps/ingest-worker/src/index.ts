import { Hono, type ExecutionContext } from 'hono';
import { BOT_REGISTRY, type BotRegistryEntry } from '@aitrafficgravity/bot-registry';
import {
  IngestBatchSchema,
  MAX_INGEST_PAYLOAD_BYTES,
} from '@aitrafficgravity/shared-types';
import {
  createBotVerifier,
  getTrustedClientIp,
  hashClientIpDaily,
  type CompiledBotVerifier,
} from '@aitrafficgravity/verifier';
import {
  extractIngestKey,
  hashIngestKey,
  timingSafeEqualHex,
  type ApiKeyStore,
} from './auth';
import {
  ColdEventBatcher,
  type EnrichedTelemetryRecord,
  type R2BucketLike,
} from './batcher';

export * from './auth';
export * from './batcher';

export interface AnalyticsEngineDataPoint {
  indexes?: string[];
  blobs?: Array<string | ArrayBuffer | null>;
  doubles?: number[];
}

export interface AnalyticsEngineDatasetLike {
  writeDataPoint(point: AnalyticsEngineDataPoint): void;
}

export type ExecutionContextLike = Pick<ExecutionContext, 'waitUntil'> &
  Partial<Pick<ExecutionContext, 'passThroughOnException' | 'props'>>;

export interface IngestAppDependencies {
  apiKeyStore: ApiKeyStore;
  analytics: AnalyticsEngineDatasetLike;
  batcher: ColdEventBatcher;
  dailyIpSalt: string;
  apiKeyPepper?: string;
  registry?: BotRegistryEntry[];
  verifier?: CompiledBotVerifier;
  verifySignatureAgent?: (input: {
    header: string;
    userAgent: string;
    path: string;
    method: string;
  }) => Promise<boolean>;
}

function parseRefererHost(rawReferer: string | undefined): string | null {
  if (!rawReferer) return null;
  try {
    return new URL(rawReferer).hostname.toLowerCase();
  } catch {
    return null;
  }
}

const TEXT_DECODER = new TextDecoder('utf-8', { fatal: false });

async function readBoundedBodyText(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false; reason: string }> {
  const declared = request.headers.get('content-length');
  if (declared) {
    const parsedLen = Number(declared);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, reason: `Payload exceeds ${maxBytes} byte limit.` };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { ok: true, text: '' };
  }

  let firstChunk: Uint8Array | null = null;
  let chunks: Uint8Array[] | null = null;
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { ok: false, reason: `Payload exceeds ${maxBytes} byte limit.` };
    }
    if (firstChunk === null) {
      firstChunk = value;
    } else if (chunks === null) {
      chunks = [firstChunk, value];
    } else {
      chunks.push(value);
    }
  }

  if (firstChunk === null) return { ok: true, text: '' };
  if (chunks === null) {
    return { ok: true, text: TEXT_DECODER.decode(firstChunk) };
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: TEXT_DECODER.decode(combined) };
}

/**
 * Builds the AGPLv3 Hono ingestion app.
 * Bot CIDR radix trees compile ONCE at startup so per-request overhead stays <1.5 ms p99 CPU.
 */
export function createIngestApp(deps: IngestAppDependencies) {
  const verifier = deps.verifier ?? createBotVerifier(deps.registry ?? BOT_REGISTRY);
  const app = new Hono();

  app.get('/health', (c) => c.json({ ok: true, service: 'ingest-worker' }));

  app.post('/v1/ingest', async (c) => {
    const rawKey = extractIngestKey(c.req.raw.headers);
    if (!rawKey) {
      return c.json({ error: 'Missing ingestion API key.', code: 'unauthorized' }, 401);
    }

    const dailyIpSalt = deps.dailyIpSalt.trim();
    if (!dailyIpSalt) {
      return c.json(
        { error: 'Ingestion salt configuration is missing.', code: 'server_misconfigured' },
        500,
      );
    }

    const keyHash = await hashIngestKey(rawKey, deps.apiKeyPepper ?? '');
    const keyRecord = await deps.apiKeyStore.lookupByHash(keyHash);
    if (
      !keyRecord ||
      !keyRecord.active ||
      !timingSafeEqualHex(keyRecord.keyHashHex.toLowerCase(), keyHash.toLowerCase())
    ) {
      return c.json({ error: 'Invalid or inactive ingestion key.', code: 'unauthorized' }, 401);
    }

    const boundedBody = await readBoundedBodyText(c.req.raw, MAX_INGEST_PAYLOAD_BYTES);
    if (!boundedBody.ok) {
      return c.json({ error: boundedBody.reason, code: 'payload_too_large' }, 413);
    }

    let rawJson: unknown;
    try {
      rawJson = JSON.parse(boundedBody.text);
    } catch {
      return c.json({ error: 'Request body must be valid JSON.', code: 'invalid_json' }, 400);
    }

    const parsed = IngestBatchSchema.safeParse(rawJson);
    if (!parsed.success) {
      return c.json(
        { error: 'Telemetry batch failed schema validation.', code: 'validation_error' },
        400,
      );
    }

    const batch = parsed.data;
    if (batch.siteId && batch.siteId !== keyRecord.siteId) {
      return c.json(
        { error: 'Batch siteId does not match authenticated ingestion key.', code: 'forbidden' },
        403,
      );
    }

    // Platform-trusted edge header only; raw IP is discarded immediately after verify + hash
    const trustedIp = getTrustedClientIp(c.req.raw.headers);
    const trustedIpHash = trustedIp ? await hashClientIpDaily(trustedIp, dailyIpSalt) : null;
    const callerHashCache = new Map<string, string>();

    let verifiedCount = 0;
    let spoofedCount = 0;
    const coldRecords: EnrichedTelemetryRecord[] = [];

    for (const event of batch.events) {
      let signatureVerified = false;
      if (event.signatureAgent && deps.verifySignatureAgent) {
        signatureVerified = await deps.verifySignatureAgent({
          header: event.signatureAgent,
          userAgent: event.userAgent,
          path: event.path,
          method: event.method,
        });
      }

      const identity = verifier.classify({
        userAgent: event.userAgent,
        ip: trustedIp,
        signatureAgentVerified: signatureVerified,
      });

      if (
        identity.verificationStatus === 'IP/CIDR Verified' ||
        identity.verificationStatus === 'Signature-Agent Verified'
      ) {
        verifiedCount += 1;
      } else if (identity.verificationStatus === 'Spoofed / Unverified UA') {
        spoofedCount += 1;
      }

      let safeIpHash: string;
      if (trustedIpHash) {
        safeIpHash = trustedIpHash;
      } else {
        const cached = callerHashCache.get(event.ipHashDaily);
        if (cached) {
          safeIpHash = cached;
        } else {
          safeIpHash = await hashClientIpDaily(event.ipHashDaily, dailyIpSalt);
          callerHashCache.set(event.ipHashDaily, safeIpHash);
        }
      }
      const refererHost = parseRefererHost(event.referer);

      // Hot analytics path: Workers Analytics Engine partitioned by indexes: [site_id]
      deps.analytics.writeDataPoint({
        indexes: [keyRecord.siteId],
        blobs: [
          keyRecord.orgId,
          identity.operator,
          identity.botName,
          identity.intent ?? '',
          identity.verificationStatus,
          event.method,
          event.path.slice(0, 256),
          refererHost ?? '',
          event.utmSource ?? '',
        ],
        doubles: [
          event.status,
          event.latencyMs,
          event.bytes,
          event.samplingWeight,
          identity.isKnownBot ? 1 : 0,
        ],
      });

      coldRecords.push({
        siteId: keyRecord.siteId,
        orgId: keyRecord.orgId,
        ts: event.ts,
        path: event.path,
        method: event.method,
        status: event.status,
        ipHashDaily: safeIpHash,
        isKnownBot: identity.isKnownBot,
        operator: identity.operator,
        botName: identity.botName,
        intent: identity.intent,
        asnOrg: identity.asnOrg,
        verificationStatus: identity.verificationStatus,
        matchedCidr: identity.matchedCidr,
        utmSource: event.utmSource ?? null,
        refererHost,
        latencyMs: event.latencyMs,
        bytes: event.bytes,
        samplingWeight: event.samplingWeight,
      });
    }

    const { shouldFlush, buffered } = deps.batcher.enqueue(coldRecords);
    if (shouldFlush) {
      const flushPromise = deps.batcher.flush();
      let ctx: ExecutionContextLike | undefined;
      try {
        ctx = c.executionCtx as ExecutionContextLike | undefined;
      } catch {
        ctx = undefined;
      }
      if (ctx && typeof ctx.waitUntil === 'function') {
        ctx.waitUntil(flushPromise);
      } else {
        await flushPromise;
      }
    }

    return c.json(
      {
        accepted: batch.events.length,
        verified: verifiedCount,
        spoofed: spoofedCount,
        buffered,
      },
      202,
    );
  });

  return app;
}

export interface IngestWorkerEnv {
  ANALYTICS: AnalyticsEngineDatasetLike;
  ARCHIVE_BUCKET: R2BucketLike;
  DAILY_IP_SALT: string;
  API_KEY_PEPPER?: string;
  R2_BATCH_SIZE?: string;
  R2_FLUSH_INTERVAL_MS?: string;
  /** Wired to Neon/Upstash key lookup adapter in Week 3. */
  API_KEY_STORE?: ApiKeyStore;
}

let cachedVerifier: CompiledBotVerifier | null = null;
let cachedBatcher: ColdEventBatcher | null = null;
let cachedConfigKey = '';
let cachedApp: ReturnType<typeof createIngestApp> | null = null;

function getOrCreateApp(env: IngestWorkerEnv) {
  const maxBatchSize = Number(env.R2_BATCH_SIZE) || 100;
  const maxFlushMs = Number(env.R2_FLUSH_INTERVAL_MS) || 60_000;
  if (!cachedVerifier) {
    cachedVerifier = createBotVerifier(BOT_REGISTRY);
  }
  if (!cachedBatcher) {
    cachedBatcher = new ColdEventBatcher(env.ARCHIVE_BUCKET, { maxBatchSize, maxFlushMs });
  }
  const configKey = `${env.DAILY_IP_SALT}|${env.API_KEY_PEPPER ?? ''}|${maxBatchSize}|${maxFlushMs}`;
  if (cachedApp && cachedConfigKey === configKey) return cachedApp;
  const fallbackStore: ApiKeyStore = { lookupByHash: async () => null };
  cachedConfigKey = configKey;
  cachedApp = createIngestApp({
    apiKeyStore: env.API_KEY_STORE ?? fallbackStore,
    analytics: env.ANALYTICS,
    batcher: cachedBatcher,
    verifier: cachedVerifier,
    dailyIpSalt: env.DAILY_IP_SALT,
    apiKeyPepper: env.API_KEY_PEPPER,
  });
  return cachedApp;
}

const worker = {
  fetch(request: Request, env: IngestWorkerEnv, ctx: ExecutionContext) {
    return getOrCreateApp(env).fetch(request, env, ctx);
  },
  scheduled(_controller: unknown, env: IngestWorkerEnv, ctx: ExecutionContextLike) {
    if (!cachedBatcher) {
      getOrCreateApp(env);
    }
    if (cachedBatcher) {
      ctx.waitUntil(cachedBatcher.flush());
    }
  },
};

export default worker;
