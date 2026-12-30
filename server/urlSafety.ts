import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '0.0.0.0',
  '::1',
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number.parseInt(part, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
    return true;
  }
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) return isPrivateIpv4(mapped);
  }
  return false;
}

export function isBlockedHostnameOrIp(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower) return true;
  if (BLOCKED_HOSTNAMES.has(lower) || lower.endsWith('.local') || lower.endsWith('.internal')) {
    return true;
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) return isPrivateIpv4(lower);
  if (ipVersion === 6) return isPrivateIpv6(lower);
  return false;
}

export function validatePublicFetchUrl(rawUrl: string): {
  allowed: boolean;
  parsed?: URL;
  reason?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { allowed: false, reason: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { allowed: false, reason: 'Only http:// and https:// URLs are allowed.' };
  }

  if (isBlockedHostnameOrIp(parsed.hostname)) {
    return { allowed: false, reason: 'Private, loopback, and internal network hosts are not allowed.' };
  }

  return { allowed: true, parsed };
}

export function isFacebookHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'facebook.com' ||
    lower.endsWith('.facebook.com') ||
    lower === 'fb.com' ||
    lower.endsWith('.fb.com')
  );
}
