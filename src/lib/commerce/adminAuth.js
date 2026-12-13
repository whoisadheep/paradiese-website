import crypto from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'paradiese_admin_session';
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;

const failedLoginBuckets = new Map();

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function getSigningSecret() {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 16) {
    return process.env.AUTH_SECRET;
  }
  const adminPw = process.env.ADMIN_PASSWORD;
  if (!adminPw) return null;
  return crypto.createHmac('sha256', 'paradiese-admin-signing-v1').update(adminPw).digest('hex');
}

export function isAdminConfigured() {
  return typeof process.env.ADMIN_PASSWORD === 'string' && process.env.ADMIN_PASSWORD.length >= 8;
}

export function verifyAdminPassword(candidatePassword) {
  const configured = process.env.ADMIN_PASSWORD;
  if (!isAdminConfigured() || typeof candidatePassword !== 'string' || !candidatePassword) {
    return false;
  }
  const expectedBuf = sha256Buffer(configured);
  const candidateBuf = sha256Buffer(candidatePassword);
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}

export function extractClientIp(req) {
  const xff = req.headers?.['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function checkLoginRateLimit(ip) {
  const now = Date.now();
  const entry = failedLoginBuckets.get(ip);
  if (!entry) return { allowed: true };

  if (entry.lockedUntil && entry.lockedUntil > now) {
    const retryAfterSec = Math.ceil((entry.lockedUntil - now) / 1000);
    return { allowed: false, retryAfterSec };
  }
  if (entry.lockedUntil && entry.lockedUntil <= now) {
    failedLoginBuckets.delete(ip);
  }
  return { allowed: true };
}

export function recordFailedLogin(ip) {
  const now = Date.now();
  const prev = failedLoginBuckets.get(ip) || { count: 0, lockedUntil: 0 };
  const nextCount = prev.count + 1;
  failedLoginBuckets.set(ip, {
    count: nextCount,
    lockedUntil: nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_MS : 0,
  });
}

export function clearFailedLogins(ip) {
  failedLoginBuckets.delete(ip);
}

export function createAdminSessionToken() {
  const secret = getSigningSecret();
  if (!secret) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    sub: 'admin',
    iat: nowSec,
    exp: nowSec + SESSION_TTL_SECONDS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
  return {
    token: `${payloadB64}.${sigB64}`,
    expiresAt: new Date(payload.exp * 1000).toISOString(),
  };
}

export function parseCookieHeader(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = part.slice(0, eqIndex).trim();
    const val = part.slice(eqIndex + 1).trim();
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

export function verifyAdminSessionToken(token) {
  const secret = getSigningSecret();
  if (!secret || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [payloadB64, providedSigB64] = token.split('.');
  if (!payloadB64 || !providedSigB64) return null;

  const expectedSigB64 = crypto
    .createHmac('sha256', secret)
    .update(payloadB64)
    .digest('base64url');

  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  const providedBuf = Buffer.from(providedSigB64, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, providedBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (decoded?.sub !== 'admin' || typeof decoded?.exp !== 'number' || decoded.exp <= nowSec) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function getAdminSession(req) {
  const cookies = parseCookieHeader(req.headers?.cookie);
  const rawToken = cookies[ADMIN_COOKIE_NAME];
  return verifyAdminSessionToken(rawToken);
}

export function setAdminCookieHeader(res, token, req) {
  const isSecure = Boolean(
    process.env.VERCEL ||
      process.env.NODE_ENV === 'production' ||
      req?.headers?.['x-forwarded-proto'] === 'https'
  );
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAdminCookieHeader(res) {
  const isSecure = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');
  const parts = [
    `${ADMIN_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=0',
  ];
  if (isSecure) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

/**
 * Guard any admin API handler: enforces no-store caching and valid admin session cookie.
 */
export function requireAdminSession(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!isAdminConfigured()) {
    res.status(503).json({
      error: 'Admin panel password is not configured. Set ADMIN_PASSWORD in Vercel Environment Variables.',
      code: 'ADMIN_NOT_CONFIGURED',
    });
    return null;
  }

  const session = getAdminSession(req);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please log in as admin.' });
    return null;
  }
  return session;
}
