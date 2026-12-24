/**
 * Privacy-safe ingestion API key hashing and lookup interface.
 * Raw API keys are hashed with Web Crypto SHA-256 and never stored or logged.
 */
export interface ApiKeyRecord {
  keyHashHex: string;
  siteId: string;
  orgId: string;
  active: boolean;
}

export interface ApiKeyStore {
  lookupByHash(hashHex: string): Promise<ApiKeyRecord | null>;
}

const HEX_LOOKUP: string[] = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, '0'),
);

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += HEX_LOOKUP[bytes[i] ?? 0] ?? '00';
  }
  return out;
}

/**
 * Constant-time string comparison for fixed-length hex digests.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function extractIngestKey(headers: Headers): string | null {
  const direct = headers.get('x-api-key')?.trim();
  if (direct) return direct;
  const auth = headers.get('authorization')?.trim();
  if (auth && /^bearer\s+/i.test(auth)) {
    const token = auth.replace(/^bearer\s+/i, '').trim();
    if (token) return token;
  }
  return null;
}

const TEXT_ENCODER = new TextEncoder();

export async function hashIngestKey(rawKey: string, pepper = ''): Promise<string> {
  const payload = pepper ? `${pepper}:${rawKey}` : rawKey;
  const encoded = TEXT_ENCODER.encode(payload);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}
