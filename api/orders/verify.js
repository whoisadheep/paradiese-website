import { and, eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { ordersTable } from '../../src/db/schema.js';
import { claimAndNotifyPrepaidOrder } from '../../src/lib/commerce/notifications.js';
import { verifyRazorpayPaymentSignature } from '../../src/lib/commerce/razorpay.js';
import { orderVerifyRequestSchema } from '../../src/lib/commerce/schemas.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const parsed = orderVerifyRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid verification payload.' });
  }

  const { orderNumber, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

  const isValid = verifyRazorpayPaymentSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!isValid) {
    return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
  }

  try {
    const db = getDb();
    if (!db && (process.env.VERCEL || process.env.NODE_ENV === 'production')) {
      return res.status(503).json({
        error: 'Order database is not configured.',
        code: 'DB_NOT_CONFIGURED',
      });
    }

    if (db) {
      const [updated] = await db
        .update(ordersTable)
        .set({
          paymentStatus: 'PAID',
          razorpayPaymentId: razorpay_payment_id,
        })
        .where(
          and(
            eq(ordersTable.orderNumber, orderNumber),
            eq(ordersTable.razorpayOrderId, razorpay_order_id)
          )
        )
        .returning({
          orderNumber: ordersTable.orderNumber,
          paymentStatus: ordersTable.paymentStatus,
        });

      if (!updated) {
        return res.status(404).json({ error: 'Matching order not found.' });
      }

      await claimAndNotifyPrepaidOrder(db, { orderNumber }).catch(() => {});
    }

    return res.status(200).json({
      ok: true,
      verified: true,
      orderNumber,
      paymentId: razorpay_payment_id,
    });
  } catch (err) {
    console.error('[orders/verify] Unexpected error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to verify payment right now.' });
  }
}
