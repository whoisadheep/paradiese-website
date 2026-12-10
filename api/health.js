import { sql } from 'drizzle-orm';
import { getDb } from '../src/db/client.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const dbConfigured = Boolean(process.env.DATABASE_URL);
  const razorpayConfigured = Boolean(
    (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID) &&
      process.env.RAZORPAY_KEY_SECRET
  );

  let dbHealthy = false;
  if (dbConfigured) {
    try {
      const db = getDb();
      if (db) {
        await db.execute(sql`SELECT 1`);
        dbHealthy = true;
      }
    } catch (err) {
      console.error('[health] DB probe failed:', err?.message || err);
      dbHealthy = false;
    }
  }

  const ok = !dbConfigured || dbHealthy;
  return res.status(ok ? 200 : 503).json({
    ok,
    service: 'paradiese-ecommerce-api',
    dbConfigured,
    dbHealthy,
    razorpayConfigured,
    timestamp: new Date().toISOString(),
  });
}
