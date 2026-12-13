import { eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { storeSettingsTable } from '../../src/db/schema.js';
import { requireAdminSession } from '../../src/lib/commerce/adminAuth.js';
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

      return res.status(200).json({ ok: true, settings: saved });
    } catch (err) {
      console.error('[admin/settings PUT] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to save storefront settings.' });
    }
  }

  res.setHeader('Allow', 'GET, PUT');
  return res.status(405).json({ error: 'Method not allowed' });
}
