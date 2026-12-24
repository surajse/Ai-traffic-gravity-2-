const TEXT_ENCODER = new TextEncoder();
const HEX_BYTE_TABLE: string[] = Array.from({ length: 256 }, (_, i) =>
  i.toString(16).padStart(2, '0'),
);

/**
 * Hashes a client IP with a daily rotating secret salt using Web Crypto SHA-256.
 * Store only the returned hex digest; discard raw client IPs immediately after verification.
 */
export async function hashClientIpDaily(ip: string, dailySalt: string): Promise<string> {
  const normalized = ip.trim().toLowerCase();
  if (!normalized || !dailySalt) {
    throw new Error('Both client IP and daily salt are required for privacy-safe hashing.');
  }
  const data = TEXT_ENCODER.encode(`${dailySalt}:${normalized}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += HEX_BYTE_TABLE[bytes[i] ?? 0] ?? '00';
  }
  return hex;
}
