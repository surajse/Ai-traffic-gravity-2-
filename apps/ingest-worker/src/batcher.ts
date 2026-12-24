import type { BotIntent, VerificationStatus } from '@aitrafficgravity/shared-types';

/**
 * Zero-PII cold-lake event record written in gzipped JSONL batches to R2.
 * Never includes a raw IP address or raw API key.
 */
export interface EnrichedTelemetryRecord {
  siteId: string;
  orgId: string;
  ts: string;
  path: string;
  method: 'GET' | 'HEAD' | 'POST';
  status: number;
  ipHashDaily: string;
  isKnownBot: boolean;
  operator: string;
  botName: string;
  intent: BotIntent | null;
  asnOrg: string | null;
  verificationStatus: VerificationStatus | 'Not a Bot';
  matchedCidr: string | null;
  utmSource: string | null;
  refererHost: string | null;
  latencyMs: number;
  bytes: number;
  samplingWeight: number;
}

export interface R2BucketLike {
  put(
    key: string,
    value: Uint8Array,
    options?: {
      httpMetadata?: {
        contentType?: string;
        contentEncoding?: string;
      };
    },
  ): Promise<unknown>;
}

const TEXT_ENCODER = new TextEncoder();

async function gzipEncode(input: string): Promise<Uint8Array> {
  const source = TEXT_ENCODER.encode(input);
  const stream = new Blob([source]).stream().pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Buffers enriched telemetry records in isolate memory and flushes to R2 as
 * gzip-compressed JSONL batches — never issuing 1 R2 PUT per incoming hit.
 */
export class ColdEventBatcher {
  private buffer: EnrichedTelemetryRecord[] = [];
  private head = 0;
  private lastFlushAt: number;
  private flushing: Promise<number> | null = null;
  private sequence = 0;

  constructor(
    private readonly bucket: R2BucketLike,
    private readonly options: {
      maxBatchSize?: number;
      maxFlushMs?: number;
      maxBufferCap?: number;
      now?: () => number;
    } = {},
  ) {
    this.lastFlushAt = (options.now ?? Date.now)();
  }

  private get maxBatchSize(): number {
    return this.options.maxBatchSize ?? 100;
  }

  private get maxFlushMs(): number {
    return this.options.maxFlushMs ?? 60_000;
  }

  private get maxBufferCap(): number {
    return this.options.maxBufferCap ?? 2000;
  }

  enqueue(records: EnrichedTelemetryRecord[]): { shouldFlush: boolean; buffered: number } {
    for (const record of records) {
      this.buffer.push(record);
      if (this.buffer.length - this.head > this.maxBufferCap) {
        this.head += 1;
        // Periodically compact to prevent unbounded backing array growth
        if (this.head >= this.maxBufferCap) {
          this.buffer = this.buffer.slice(this.head);
          this.head = 0;
        }
      }
    }
    const buffered = this.buffer.length - this.head;
    const nowMs = (this.options.now ?? Date.now)();
    const shouldFlush =
      buffered >= this.maxBatchSize || nowMs - this.lastFlushAt >= this.maxFlushMs;
    return { shouldFlush, buffered };
  }

  async flush(): Promise<number> {
    if (this.flushing) return this.flushing;
    const activeCount = this.buffer.length - this.head;
    if (activeCount === 0) return 0;

    const batch = this.head === 0 ? this.buffer : this.buffer.slice(this.head);
    this.buffer = [];
    this.head = 0;
    this.lastFlushAt = (this.options.now ?? Date.now)();

    const run = async (): Promise<number> => {
      try {
        const firstTs = batch[0]?.ts ?? new Date().toISOString();
        const datePrefix = firstTs.slice(0, 10).replace(/[^0-9-]/g, '') || 'unknown-date';
        this.sequence += 1;
        const key = `events/dt=${datePrefix}/batch-${Date.now()}-${this.sequence}.jsonl.gz`;
        const jsonl = batch.map((row) => JSON.stringify(row)).join('\n') + '\n';
        const compressed = await gzipEncode(jsonl);

        await this.bucket.put(key, compressed, {
          httpMetadata: {
            contentType: 'application/x-ndjson',
            contentEncoding: 'gzip',
          },
        });
        return batch.length;
      } catch (err) {
        // Re-prepend failed batch ahead of newly buffered records, bounded by maxBufferCap
        const current = this.head === 0 ? this.buffer : this.buffer.slice(this.head);
        const restored = batch.concat(current);
        this.buffer =
          restored.length > this.maxBufferCap
            ? restored.slice(restored.length - this.maxBufferCap)
            : restored;
        this.head = 0;
        throw err;
      }
    };

    this.flushing = run().finally(() => {
      this.flushing = null;
    });
    return this.flushing;
  }

  get pendingCount(): number {
    return this.buffer.length - this.head;
  }
}
