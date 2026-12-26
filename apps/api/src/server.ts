import { createServer } from 'node:http';
import { MAX_WEBHOOK_BYTES, createApiApp } from './index';

const rawPort = Number(process.env.PORT ?? 8787);
const port = Number.isInteger(rawPort) && rawPort >= 1 && rawPort <= 65535 ? rawPort : 8787;
const host = process.env.HOST?.trim() || '0.0.0.0';
const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const app = createApiApp({
  polarWebhookSecret: process.env.POLAR_WEBHOOK_SECRET,
  allowedOrigins,
});

function sanitizeRequestPath(rawUrl: string | undefined): string | null {
  const path = rawUrl ?? '/';
  if (!path.startsWith('/') || /[\x00-\x1f\x7f]/.test(path)) return null;
  return path;
}

const server = createServer(async (req, res) => {
  try {
    const safePath = sanitizeRequestPath(req.url);
    if (!safePath) {
      res.statusCode = 400;
      res.end('Invalid request path');
      return;
    }

    const declaredLen = Number(req.headers['content-length']);
    if (Number.isFinite(declaredLen) && declaredLen > MAX_WEBHOOK_BYTES) {
      res.statusCode = 413;
      res.end('Payload too large');
      req.resume();
      return;
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.byteLength;
      if (totalBytes > MAX_WEBHOOK_BYTES) {
        res.statusCode = 413;
        res.end('Payload too large');
        req.destroy();
        return;
      }
      chunks.push(buf);
    }

    const url = `http://127.0.0.1:${port}${safePath}`;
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
    webRes.headers.forEach((value, key) => {
      if (key.toLowerCase() !== 'set-cookie') {
        res.setHeader(key, value);
      }
    });
    const setCookies =
      typeof webRes.headers.getSetCookie === 'function' ? webRes.headers.getSetCookie() : [];
    if (setCookies.length > 0) {
      res.setHeader('set-cookie', setCookies);
    }

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.end(buf);
  } catch {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end('Internal server error');
    } else {
      res.end();
    }
  }
});

server.headersTimeout = 10_000;
server.requestTimeout = 15_000;
server.keepAliveTimeout = 5_000;

function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down aitrafficgravity-api...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.listen(port, host, () => {
  console.log(`aitrafficgravity-api listening on ${host}:${port}`);
});
