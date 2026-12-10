import { eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { ordersTable } from '../../src/db/schema.js';

const ORDER_NUMBER_REGEX = /^PRD-\d{8}-[A-F0-9]{6}$/;

/**
 * Public non-PII order status lookup used when refreshing /orders/:orderNumber.
 * Never exposes customer phone numbers or street addresses without session authentication.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const orderNumber = typeof req.query?.orderNumber === 'string' ? req.query.orderNumber.trim() : '';
  if (!ORDER_NUMBER_REGEX.test(orderNumber)) {
    return res.status(400).json({ error: 'Invalid order number format.' });
  }

  try {
    const db = getDb();
    if (!db) {
      return res.status(404).json({ error: 'Order record unavailable.' });
    }

    const [row] = await db
      .select({
        orderNumber: ordersTable.orderNumber,
        paymentMethod: ordersTable.paymentMethod,
        paymentStatus: ordersTable.paymentStatus,
        fulfillmentStatus: ordersTable.fulfillmentStatus,
        subtotalPaise: ordersTable.subtotalPaise,
        shippingPaise: ordersTable.shippingPaise,
        totalPaise: ordersTable.totalPaise,
        shippingState: ordersTable.shippingState,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .where(eq(ordersTable.orderNumber, orderNumber))
      .limit(1);

    if (!row) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    return res.status(200).json({
      ok: true,
      order: {
        orderNumber: row.orderNumber,
        paymentMethod: row.paymentMethod,
        paymentStatus: row.paymentStatus,
        fulfillmentStatus: row.fulfillmentStatus,
        shippingState: row.shippingState,
        createdAt: row.createdAt,
        totals: {
          subtotalPaise: row.subtotalPaise,
          shippingPaise: row.shippingPaise,
          totalPaise: row.totalPaise,
        },
      },
    });
  } catch (err) {
    console.error('[orders/get] Lookup error:', err?.message || err);
    return res.status(500).json({ error: 'Unable to load order status.' });
  }
}
