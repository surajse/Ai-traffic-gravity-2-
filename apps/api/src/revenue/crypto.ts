const TEXT_ENCODER = new TextEncoder();
export const MAX_REVENUE_WEBHOOK_AGE_SEC = 300; // ±5 minute replay window

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += (bytes[i] ?? 0).toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0 || hex.length === 0) {
    return null;
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

export function base64ToBytes(raw: string): Uint8Array | null {
  if (!raw || raw.length > 512 || !/^[A-Za-z0-9+/]+={0,2}$/.test(raw) || raw.length % 4 !== 0) {
    return null;
  }
  try {
    const binary = atob(raw);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    if (bytesToBase64(out) !== raw) return null;
    return out;
  } catch {
    return null;
  }
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength === 0 || a.byteLength !== b.byteLength) return false;
  let diff = 0;
  for (let i = 0; i < a.byteLength; i++) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', TEXT_ENCODER.encode(input));
  return bytesToHex(new Uint8Array(digest));
}

export async function computeHmacSha256Bytes(payload: string, secret: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    TEXT_ENCODER.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, TEXT_ENCODER.encode(payload));
  return new Uint8Array(sig);
}

export async function computeHmacSha256Hex(payload: string, secret: string): Promise<string> {
  return bytesToHex(await computeHmacSha256Bytes(payload, secret));
}

export async function computeHmacSha256Base64(payload: string, secret: string): Promise<string> {
  return bytesToBase64(await computeHmacSha256Bytes(payload, secret));
}

export function verifyUnixTimestampWindow(
  rawTimestamp: string,
  nowSec?: number,
  maxAgeSec = MAX_REVENUE_WEBHOOK_AGE_SEC,
): { ok: true; tsSec: number } | { ok: false; reason: string } {
  if (!/^\d{1,12}$/.test(rawTimestamp)) {
    return { ok: false, reason: 'Invalid webhook timestamp format.' };
  }
  const tsSec = Number(rawTimestamp);
  if (!Number.isSafeInteger(tsSec)) {
    return { ok: false, reason: 'Invalid webhook timestamp value.' };
  }
  const current = nowSec ?? Math.floor(Date.now() / 1000);
  if (Math.abs(current - tsSec) > maxAgeSec) {
    return { ok: false, reason: 'Webhook timestamp is outside the 5-minute replay window.' };
  }
  return { ok: true, tsSec };
}

export function verifyIsoTimestampWindow(
  rawIso: string,
  nowSec?: number,
  maxAgeSec = MAX_REVENUE_WEBHOOK_AGE_SEC,
): { ok: true; tsSec: number } | { ok: false; reason: string } {
  const trimmed = rawIso.trim();
  if (!trimmed || trimmed.length > 64) {
    return { ok: false, reason: 'Missing or invalid webhook timestamp header.' };
  }
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) {
    return { ok: false, reason: 'Webhook timestamp header is not a valid ISO-8601 date.' };
  }
  const tsSec = Math.floor(ms / 1000);
  const current = nowSec ?? Math.floor(Date.now() / 1000);
  if (Math.abs(current - tsSec) > maxAgeSec) {
    return { ok: false, reason: 'Webhook timestamp is outside the 5-minute replay window.' };
  }
  return { ok: true, tsSec };
}

/**
 * Strictly parses a decimal monetary string (e.g. "49.95") into integer cents
 * without floating-point precision drift.
 */
export function parseDecimalToCents(raw: string): number | null {
  const trimmed = raw.trim();
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const whole = Number(match[1]);
  const fracRaw = (match[2] ?? '').padEnd(2, '0');
  const frac = Number(fracRaw);
  const total = whole * 100 + frac;
  if (!Number.isSafeInteger(total) || total < 0 || total > 100_000_000_00) {
    return null;
  }
  return total;
}

export function sanitizeLandingPath(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith('/')) return undefined;
  const withoutFragment = trimmed.split('#')[0] ?? '/';
  const withoutQuery = withoutFragment.split('?')[0] ?? '/';
  if (withoutQuery.length > 2048 || /[\x00-\x1f\x7f]/.test(withoutQuery)) return undefined;
  return withoutQuery;
}
