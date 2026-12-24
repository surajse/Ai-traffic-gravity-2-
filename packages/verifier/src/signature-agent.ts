export interface SignatureAgentVerifyInput {
  signatureAgentHeader: string | null;
  signatureHeader: string | null;
  signatureInputHeader: string | null;
  authority: string;
  path: string;
  publicKeySpkiBase64: string;
  nowUnixSec?: number;
  maxAgeSec?: number;
  maxClockSkewSec?: number;
}

export interface SignatureAgentVerifyResult {
  verified: boolean;
  signatureAgent: string | null;
  reason?: string;
}

function decodeBase64ToBytes(b64: string): Uint8Array | null {
  const cleaned = b64.trim();
  if (!cleaned || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) return null;
  try {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

/**
 * Constructs the canonical Web Bot Auth / RFC 9421-style signature base string.
 */
export function buildSignatureAgentBase(input: {
  authority: string;
  path: string;
  signatureAgent: string;
  createdUnixSec: number;
}): string {
  return [
    `"@authority": ${input.authority.trim().toLowerCase()}`,
    `"@path": ${input.path.trim()}`,
    `"signature-agent": ${input.signatureAgent.trim()}`,
    `"@signature-params": ("@authority" "@path" "signature-agent");created=${input.createdUnixSec};alg="ed25519"`,
  ].join('\n');
}

function parseCreatedParam(signatureInput: string): number | null {
  const match = /;created=(\d{9,12})\b/.exec(signatureInput);
  if (!match?.[1]) return null;
  const parsed = Number(match[1]);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parseSignatureValue(signatureHeader: string): string | null {
  // Accept RFC 9421 dictionary format `sig1=:BASE64:` or bare base64 string
  const dictMatch = /=\:([A-Za-z0-9+/=]+)\:/.exec(signatureHeader);
  if (dictMatch?.[1]) return dictMatch[1];
  return signatureHeader.trim() || null;
}

/**
 * Verifies a Web Bot Auth `Signature-Agent` Ed25519 request signature using
 * Web Crypto API (`crypto.subtle`) — native to Cloudflare Workers and Node 20+.
 * Always fails closed without throwing.
 */
export async function verifySignatureAgentHeader(
  input: SignatureAgentVerifyInput,
): Promise<SignatureAgentVerifyResult> {
  const agent = input.signatureAgentHeader?.trim() ?? '';
  const sigHeader = input.signatureHeader?.trim() ?? '';
  const sigInput = input.signatureInputHeader?.trim() ?? '';

  if (!agent || !sigHeader || !sigInput) {
    return {
      verified: false,
      signatureAgent: agent || null,
      reason: 'Missing Signature-Agent, Signature, or Signature-Input header.',
    };
  }

  const created = parseCreatedParam(sigInput);
  if (created === null) {
    return {
      verified: false,
      signatureAgent: agent,
      reason: 'Missing or invalid created timestamp in Signature-Input.',
    };
  }

  const now = input.nowUnixSec ?? Math.floor(Date.now() / 1000);
  const maxAge = input.maxAgeSec ?? 300;
  const maxSkew = input.maxClockSkewSec ?? 30;
  if (created > now + maxSkew || now - created > maxAge) {
    return {
      verified: false,
      signatureAgent: agent,
      reason: 'Signature timestamp is expired or outside clock skew tolerance.',
    };
  }

  const sigB64 = parseSignatureValue(sigHeader);
  if (!sigB64) {
    return {
      verified: false,
      signatureAgent: agent,
      reason: 'Unable to parse Signature header.',
    };
  }

  const sigBytes = decodeBase64ToBytes(sigB64);
  const keyBytes = decodeBase64ToBytes(input.publicKeySpkiBase64);
  if (!sigBytes || !keyBytes) {
    return {
      verified: false,
      signatureAgent: agent,
      reason: 'Invalid base64 encoding in signature or public key.',
    };
  }

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'spki',
      toArrayBuffer(keyBytes),
      { name: 'Ed25519' },
      false,
      ['verify'],
    );
    const base = buildSignatureAgentBase({
      authority: input.authority,
      path: input.path,
      signatureAgent: agent,
      createdUnixSec: created,
    });
    const ok = await crypto.subtle.verify(
      { name: 'Ed25519' },
      cryptoKey,
      toArrayBuffer(sigBytes),
      toArrayBuffer(new TextEncoder().encode(base)),
    );
    return ok
      ? { verified: true, signatureAgent: agent }
      : { verified: false, signatureAgent: agent, reason: 'Ed25519 signature verification failed.' };
  } catch (err) {
    return {
      verified: false,
      signatureAgent: agent,
      reason: err instanceof Error ? err.message : 'Web Crypto verification error.',
    };
  }
}
