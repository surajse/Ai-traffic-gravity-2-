import { createServer } from 'node:http';
import { createApiApp } from './index';

const port = Number(process.env.PORT ?? 8787);
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = createApiApp({
  polarWebhookSecret: process.env.POLAR_WEBHOOK_SECRET,
  allowedOrigins,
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
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.end(buf);
  } catch {
    res.statusCode = 500;
    res.end('Internal server error');
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`aitrafficgravity-api listening on :${port}`);
});
