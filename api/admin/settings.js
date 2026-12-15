import { eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { storeSettingsTable } from '../../src/db/schema.js';
import { requireAdminSession } from '../../src/lib/commerce/adminAuth.js';
import {
  getNotificationCapabilities,
  sendOrderConfirmedAlerts,
} from '../../src/lib/commerce/notifications.js';
import { storeSettingsUpdateSchema } from '../../src/lib/commerce/schemas.js';
import { DEFAULT_STORE_SETTINGS } from '../../src/lib/commerce/storeDefaults.js';

export default async function handler(req, res) {
  const session = requireAdminSession(req, res);
  if (!session) return undefined;

  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Database is not configured.', code: 'DB_NOT_CONFIGURED' });
  }

  if (req.method === 'GET') {
    try {
      const [row] = await db
        .select()
        .from(storeSettingsTable)
        .where(eq(storeSettingsTable.id, 'default'))
        .limit(1);

      return res.status(200).json({
        ok: true,
        settings: row ? { ...DEFAULT_STORE_SETTINGS, ...row } : DEFAULT_STORE_SETTINGS,
        alertCapabilities: getNotificationCapabilities(),
      });
    } catch (err) {
      console.error('[admin/settings GET] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to load storefront settings.' });
    }
  }

  if (req.method === 'PUT') {
    const parsed = storeSettingsUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid storefront settings payload.',
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    try {
      const [saved] = await db
        .insert(storeSettingsTable)
        .values({
          id: 'default',
          ...data,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: storeSettingsTable.id,
          set: {
            ...data,
            updatedAt: new Date(),
          },
        })
        .returning();

      return res.status(200).json({
        ok: true,
        settings: saved,
        alertCapabilities: getNotificationCapabilities(),
      });
    } catch (err) {
      console.error('[admin/settings PUT] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to save storefront settings.' });
    }
  }

  if (req.method === 'POST') {
    if (req.body?.action !== 'test_alert') {
      return res.status(400).json({ error: 'Unsupported settings action.' });
    }

    const caps = getNotificationCapabilities();
    if (!caps.anyConfigured) {
      return res.status(503).json({
        error:
          'No alert channels configured yet. Add TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID and/or RESEND_API_KEY in Vercel Environment Variables.',
        code: 'ALERTS_NOT_CONFIGURED',
      });
    }

    try {
      const results = await sendOrderConfirmedAlerts({
        db,
        order: {
          orderNumber: 'PRD-TEST-ALERT',
          shippingName: 'Test Store Owner',
          shippingPhone: '9920329133',
          shippingAddress: 'Gurudev Shopping Plaza, Bhiwandi, Maharashtra, 421302',
          paymentMethod: 'PREPAID',
          paymentStatus: 'PAID',
          totalPaise: 101800,
          items: [
            { productName: 'Tomato Powder (500 g)', quantity: 2, totalPaise: 95800 },
            { productName: 'Shipping Fee', quantity: 1, totalPaise: 6000 },
          ],
        },
      });
      const anyOk = results.some((r) => r.ok);
      return res.status(anyOk ? 200 : 502).json({
        ok: anyOk,
        results,
        error: anyOk ? undefined : 'Alert delivery failed — check token / chat ID / email settings.',
      });
    } catch (err) {
      console.error('[admin/settings test_alert] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to send test alert.' });
    }
  }

  res.setHeader('Allow', 'GET, PUT, POST');
  return res.status(405).json({ error: 'Method not allowed' });
}
