/**
 * Hashes a client IP with a daily rotating secret salt using Web Crypto SHA-256.
 * Store only the returned hex digest; discard raw client IPs immediately after verification.
 */
export async function hashClientIpDaily(ip: string, dailySalt: string): Promise<string> {
  if (!ip.trim() || !dailySalt) {
    throw new Error('Both client IP and daily salt are required for privacy-safe hashing.');
  }
  const data = new TextEncoder().encode(`${dailySalt}:${ip.trim().toLowerCase()}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (const b of bytes) {
    hex += b.toString(16).padStart(2, '0');
  }
  return hex;
}
