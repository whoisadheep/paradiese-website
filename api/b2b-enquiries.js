import { getDb } from '../src/db/client.js';
import { b2bEnquiriesTable } from '../src/db/schema.js';
import { sendB2BLeadAlerts } from '../src/lib/commerce/notifications.js';
import { b2bEnquirySchema } from '../src/lib/commerce/schemas.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const parsed = b2bEnquirySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Validation failed',
      issues: parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  const data = parsed.data;

  try {
    const db = getDb();
    let persistedId = null;

    if (db) {
      const [inserted] = await db
        .insert(b2bEnquiriesTable)
        .values({
          businessName: data.businessName,
          contactName: data.contactName,
          phone: data.phone,
          email: data.email,
          gstin: data.gstin || null,
          productInterest: data.productInterest,
          estimatedMonthlyKg: data.estimatedMonthlyKg,
          notes: data.notes || null,
          marketingConsent: data.marketingConsent,
        })
        .returning({ id: b2bEnquiriesTable.id });
      persistedId = inserted?.id ?? null;
    }

    await sendB2BLeadAlerts({ db, enquiry: data }).catch(() => {});

    return res.status(201).json({
      ok: true,
      id: persistedId,
      persisted: Boolean(persistedId),
      enquiry: {
        businessName: data.businessName,
        contactName: data.contactName,
        estimatedMonthlyKg: data.estimatedMonthlyKg,
      },
    });
  } catch (err) {
    console.error('[b2b-enquiries] Database insert failed:', err?.message || err);
    return res.status(500).json({ error: 'Unable to record B2B enquiry right now.' });
  }
}
