import { createServer } from 'node:http';
import { ColdEventBatcher, createIngestApp } from './index';

const port = Number(process.env.PORT ?? 8788);
const batcher = new ColdEventBatcher(
  {
    async put(key, bytes) {
      console.log(`[self-host] flushed cold batch ${key} (${bytes.byteLength} bytes)`);
    },
  },
  {
    maxBatchSize: Number(process.env.R2_BATCH_SIZE ?? 100),
    maxFlushMs: Number(process.env.R2_FLUSH_INTERVAL_MS ?? 60_000),
  },
);

const app = createIngestApp({
  apiKeyStore: { lookupByHash: async () => null },
  analytics: { writeDataPoint() {} },
  batcher,
  dailyIpSalt: process.env.DAILY_IP_SALT ?? '',
  apiKeyPepper: process.env.API_KEY_PEPPER,
});

const server = createServer(async (req, res) => {
  try {
    const url = `http://127.0.0.1:${port}${req.url ?? '/'}`;
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD' && chunks.length > 0;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (typeof value === 'string') headers.set(key, value);
      else if (Array.isArray(value)) headers.set(key, value.join(', '));
    }
    const webRes = await app.fetch(
      new Request(url, {
        method: req.method,
        headers,
        body: hasBody ? Buffer.concat(chunks) : undefined,
      }),
    );
    res.statusCode = webRes.status;
    webRes.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await webRes.arrayBuffer()));
  } catch {
    res.statusCode = 500;
    res.end('Internal server error');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`aitrafficgravity-ingest listening on :${port}`);
});
