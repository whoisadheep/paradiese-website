import {
  checkLoginRateLimit,
  clearAdminCookieHeader,
  clearFailedLogins,
  createAdminSessionToken,
  extractClientIp,
  getAdminSession,
  isAdminConfigured,
  recordFailedLogin,
  setAdminCookieHeader,
  verifyAdminPassword,
} from '../../src/lib/commerce/adminAuth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    const configured = isAdminConfigured();
    const session = configured ? getAdminSession(req) : null;
    return res.status(200).json({
      ok: true,
      configured,
      authenticated: Boolean(session),
      expiresAt: session ? new Date(session.exp * 1000).toISOString() : null,
    });
  }

  if (req.method === 'POST') {
    if (!isAdminConfigured()) {
      return res.status(503).json({
        error:
          'Admin panel password is not configured. Set ADMIN_PASSWORD in Vercel Environment Variables.',
        code: 'ADMIN_NOT_CONFIGURED',
      });
    }

    const clientIp = extractClientIp(req);
    const limit = checkLoginRateLimit(clientIp);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return res.status(429).json({
        error: `Too many login attempts. Try again in ${limit.retryAfterSec} seconds.`,
      });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyAdminPassword(password)) {
      recordFailedLogin(clientIp);
      return res.status(401).json({ error: 'Invalid admin password.' });
    }

    clearFailedLogins(clientIp);
    const created = createAdminSessionToken();
    if (!created) {
      return res.status(500).json({ error: 'Failed to issue admin session.' });
    }

    setAdminCookieHeader(res, created.token, req);
    return res.status(200).json({
      ok: true,
      authenticated: true,
      expiresAt: created.expiresAt,
    });
  }

  if (req.method === 'DELETE') {
    clearAdminCookieHeader(res);
    return res.status(200).json({ ok: true, authenticated: false });
  }

  res.setHeader('Allow', 'GET, POST, DELETE');
  return res.status(405).json({ error: 'Method not allowed' });
}
