export function parseIpv4ToInt(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const octet = Number(part);
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null;
    value = ((value << 8) | octet) >>> 0;
  }
  return value;
}

export function matchesCidrIpv4(ip: string, cidr: string): boolean {
  const [networkStr, prefixStr] = cidr.split('/');
  if (!networkStr || prefixStr === undefined || !/^\d{1,2}$/.test(prefixStr)) {
    return false;
  }
  const prefix = Number(prefixStr);
  if (prefix < 0 || prefix > 32) return false;

  const ipInt = parseIpv4ToInt(ip);
  const netInt = parseIpv4ToInt(networkStr);
  if (ipInt === null || netInt === null) return false;

  if (prefix === 0) return true;
  const mask = (~((1 << (32 - prefix)) - 1)) >>> 0;
  return (ipInt & mask) === (netInt & mask);
}

const IPV6_ALL_ONES = (1n << 128n) - 1n;

export function parseIpv6ToBigInt(ip: string): bigint | null {
  const raw = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!raw || !raw.includes(':')) return null;

  // Reject zone IDs or multiple :: compressors
  if (raw.includes('%')) return null;
  const doubleColonParts = raw.split('::');
  if (doubleColonParts.length > 2) return null;

  const expandGroup = (segment: string): number[] | null => {
    if (!segment) return [];
    const tokens = segment.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (!tok) return null;
      if (tok.includes('.')) {
        // Dotted-quad IPv4 tail allowed only as the final element (e.g. ::ffff:135.234.64.1)
        if (i !== tokens.length - 1) return null;
        const v4 = parseIpv4ToInt(tok);
        if (v4 === null) return null;
        out.push((v4 >>> 16) & 0xffff, v4 & 0xffff);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        out.push(parseInt(tok, 16));
      }
    }
    return out;
  };

  let hextets: number[];
  if (doubleColonParts.length === 2) {
    const left = expandGroup(doubleColonParts[0] ?? '');
    const right = expandGroup(doubleColonParts[1] ?? '');
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    hextets = [...left, ...Array<number>(missing).fill(0), ...right];
  } else {
    const full = expandGroup(raw);
    if (!full || full.length !== 8) return null;
    hextets = full;
  }

  let value = 0n;
  for (const h of hextets) {
    value = (value << 16n) | BigInt(h);
  }
  return value;
}

export function matchesCidrIpv6(ip: string, cidr: string): boolean {
  const [networkStr, prefixStr] = cidr.split('/');
  if (!networkStr || prefixStr === undefined || !/^\d{1,3}$/.test(prefixStr)) {
    return false;
  }
  const prefix = Number(prefixStr);
  if (prefix < 0 || prefix > 128) return false;

  const ipVal = parseIpv6ToBigInt(ip);
  const netVal = parseIpv6ToBigInt(networkStr);
  if (ipVal === null || netVal === null) return false;

  if (prefix === 0) return true;
  const shift = BigInt(128 - prefix);
  const mask = (IPV6_ALL_ONES << shift) & IPV6_ALL_ONES;
  return (ipVal & mask) === (netVal & mask);
}

interface RadixNode {
  left: RadixNode | null;
  right: RadixNode | null;
  cidr: string | null;
}

/**
 * Pre-compiled IPv4 binary radix tree for O(32) zero-allocation edge lookups.
 * Keeps Cloudflare Workers ingestion strictly under 1.5 ms p99 CPU.
 */
export class Ipv4RadixTree {
  private readonly root: RadixNode = { left: null, right: null, cidr: null };
  private count = 0;

  insert(cidr: string): boolean {
    const [networkStr, prefixStr] = cidr.split('/');
    if (!networkStr || prefixStr === undefined || !/^\d{1,2}$/.test(prefixStr)) {
      return false;
    }
    const prefix = Number(prefixStr);
    if (prefix < 0 || prefix > 32) return false;
    const netInt = parseIpv4ToInt(networkStr);
    if (netInt === null) return false;

    let node = this.root;
    for (let bit = 31; bit >= 32 - prefix; bit--) {
      const isOne = ((netInt >>> bit) & 1) === 1;
      if (isOne) {
        if (!node.right) node.right = { left: null, right: null, cidr: null };
        node = node.right;
      } else {
        if (!node.left) node.left = { left: null, right: null, cidr: null };
        node = node.left;
      }
    }
    node.cidr = cidr;
    this.count += 1;
    return true;
  }

  matchInt(ipInt: number): string | null {
    let node: RadixNode | null = this.root;
    let best: string | null = node.cidr;
    for (let bit = 31; bit >= 0; bit--) {
      if (!node) break;
      const isOne = ((ipInt >>> bit) & 1) === 1;
      node = isOne ? node.right : node.left;
      if (node && node.cidr !== null) best = node.cidr;
    }
    return best;
  }

  match(ip: string): string | null {
    const ipInt = parseIpv4ToInt(ip);
    if (ipInt === null) return null;
    return this.matchInt(ipInt);
  }

  get size(): number {
    return this.count;
  }
}

interface Ipv6Entry {
  maskedNet: bigint;
  mask: bigint;
  cidr: string;
}

/**
 * Dual-stack CIDR matcher combining a pre-compiled IPv4 radix tree
 * with a pre-masked IPv6 128-bit prefix table (including IPv4-mapped IPv6).
 */
export class CidrMatcher {
  private readonly v4 = new Ipv4RadixTree();
  private readonly v6: Ipv6Entry[] = [];

  constructor(cidrs: string[]) {
    for (const cidr of cidrs) {
      if (cidr.includes(':')) {
        const [netStr, prefixStr] = cidr.split('/');
        if (!netStr || prefixStr === undefined || !/^\d{1,3}$/.test(prefixStr)) continue;
        const prefix = Number(prefixStr);
        if (prefix < 0 || prefix > 128) continue;
        const netVal = parseIpv6ToBigInt(netStr);
        if (netVal === null) continue;
        const mask = prefix === 0 ? 0n : (IPV6_ALL_ONES << BigInt(128 - prefix)) & IPV6_ALL_ONES;
        this.v6.push({ maskedNet: netVal & mask, mask, cidr });
      } else {
        this.v4.insert(cidr);
      }
    }
    // Sort most-specific IPv6 prefix first for deterministic longest-prefix match
    this.v6.sort((a, b) => (a.mask > b.mask ? -1 : a.mask < b.mask ? 1 : 0));
  }

  match(ip: string): string | null {
    const trimmed = ip.trim();
    if (!trimmed) return null;

    if (trimmed.includes(':')) {
      const v6Val = parseIpv6ToBigInt(trimmed);
      if (v6Val === null) return null;

      for (const entry of this.v6) {
        if ((v6Val & entry.mask) === entry.maskedNet) return entry.cidr;
      }

      // Check IPv4-mapped IPv6 addresses (::ffff:0:0/96) against IPv4 radix tree
      const mappedPrefix = 0xffff00000000n;
      if ((v6Val >> 32n) === 0xffffn || (v6Val & (0xffffffffffffffffffffffffn << 32n)) === mappedPrefix) {
        return this.v4.matchInt(Number(v6Val & 0xffffffffn));
      }
      return null;
    }

    return this.v4.match(trimmed);
  }
}
