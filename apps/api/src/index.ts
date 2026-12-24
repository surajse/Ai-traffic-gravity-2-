import { Hono } from 'hono';
import { z } from 'zod';
import { runPublicAudit, type PublicAuditDeps } from './audit';

export * from './audit';

const MAX_REQUEST_BYTES = 4096;

const PublicAuditRequestSchema = z.object({
  url: z.string().min(1).max(2048),
});

async function readBoundedJsonBody(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; value: unknown } | { ok: false; status: 400 | 413; error: string }> {
  const declared = request.headers.get('content-length');
  if (declared) {
    const parsedLen = Number(declared);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, status: 413, error: `Request exceeds ${maxBytes} byte cap.` };
    }
  }
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 400, error: 'Missing JSON request body.' };

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { ok: false, status: 413, error: `Request exceeds ${maxBytes} byte cap.` };
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return {
      ok: true,
      value: JSON.parse(new TextDecoder('utf-8', { fatal: false }).decode(combined)),
    };
  } catch {
    return { ok: false, status: 400, error: 'Request body must be valid JSON.' };
  }
}

export function createApiApp(auditDeps: PublicAuditDeps = {}) {
  const app = new Hono();

  app.get('/health', (c) => c.json({ ok: true, service: 'api' }));

  app.post('/v1/public/audit', async (c) => {
    const body = await readBoundedJsonBody(c.req.raw, MAX_REQUEST_BYTES);
    if (!body.ok) {
      return c.json({ error: body.error, code: body.status === 413 ? 'payload_too_large' : 'invalid_json' }, body.status);
    }

    const parsed = PublicAuditRequestSchema.safeParse(body.value);
    if (!parsed.success) {
      return c.json(
        { error: 'Provide a JSON body with a valid public HTTPS url string.', code: 'validation_error' },
        400,
      );
    }

    const outcome = await runPublicAudit(parsed.data.url, auditDeps);
    if (!outcome.ok) {
      return c.json({ error: outcome.error, code: outcome.code }, outcome.status);
    }

    return c.json(outcome.result, 200, { 'cache-control': 'no-store' });
  });

  return app;
}

const defaultApp = createApiApp();

export default defaultApp;
