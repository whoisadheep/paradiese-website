import { desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import {
  b2bEnquiriesTable,
  inventoryBatchesTable,
  orderItemsTable,
  ordersTable,
  productsTable,
  webhookEventsTable,
} from '../../src/db/schema.js';
import { requireAdminSession } from '../../src/lib/commerce/adminAuth.js';
import { adminOrderPatchSchema } from '../../src/lib/commerce/schemas.js';

export default async function handler(req, res) {
  const session = requireAdminSession(req, res);
  if (!session) return undefined;

  const db = getDb();
  if (!db) {
    return res.status(503).json({
      error: 'Database is not configured.',
      code: 'DB_NOT_CONFIGURED',
    });
  }

  if (req.method === 'GET') {
    try {
      const [orders, enquiries, webhooks, dbProducts, batches] = await Promise.all([
        db.select().from(ordersTable).orderBy(desc(ordersTable.createdAt)).limit(100),
        db.select().from(b2bEnquiriesTable).orderBy(desc(b2bEnquiriesTable.createdAt)).limit(100),
        db.select().from(webhookEventsTable).orderBy(desc(webhookEventsTable.processedAt)).limit(25),
        db.select({ id: productsTable.id, isActive: productsTable.isActive }).from(productsTable),
        db
          .select({
            variantId: inventoryBatchesTable.variantId,
            qtyAvailable: inventoryBatchesTable.qtyAvailable,
            expiresAt: inventoryBatchesTable.expiresAt,
          })
          .from(inventoryBatchesTable),
      ]);

      const orderIds = orders.map((o) => o.id);
      const items =
        orderIds.length > 0
          ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orderIds))
          : [];

      const itemsByOrderId = new Map();
      for (const item of items) {
        const list = itemsByOrderId.get(item.orderId) || [];
        list.push(item);
        itemsByOrderId.set(item.orderId, list);
      }

      const hydratedOrders = orders.map((o) => ({
        ...o,
        items: itemsByOrderId.get(o.id) || [],
      }));

      const totalRevenuePaise = orders
        .filter((o) => o.paymentStatus === 'PAID' || o.paymentStatus === 'COD_CONFIRMED')
        .reduce((sum, o) => sum + (o.totalPaise || 0), 0);

      const unfulfilledCount = orders.filter(
        (o) =>
          o.fulfillmentStatus === 'UNFULFILLED' &&
          (o.paymentStatus === 'PAID' || o.paymentStatus === 'COD_CONFIRMED')
      ).length;

      const lowStockVariants = batches.filter((b) => (b.qtyAvailable || 0) <= 15).length;
      const soonCutoffMs = Date.now() + 45 * 24 * 60 * 60 * 1000;
      const expiringSoonVariants = batches.filter((b) => {
        if (!b.expiresAt || (b.qtyAvailable || 0) <= 0) return false;
        const expMs = new Date(b.expiresAt).getTime();
        return Number.isFinite(expMs) && expMs <= soonCutoffMs;
      }).length;

      return res.status(200).json({
        ok: true,
        metrics: {
          totalRevenuePaise,
          totalOrders: orders.length,
          unfulfilledCount,
          newB2bCount: enquiries.filter((e) => e.status === 'NEW').length,
          activeProductsCount: dbProducts.filter((p) => p.isActive).length,
          lowStockVariants,
          expiringSoonVariants,
          razorpayConfigured: Boolean(
            (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID) &&
              process.env.RAZORPAY_KEY_SECRET
          ),
        },
        orders: hydratedOrders,
        b2bEnquiries: enquiries,
        webhooks,
      });
    } catch (err) {
      console.error('[admin/orders GET] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to load admin orders data.' });
    }
  }

  if (req.method === 'PATCH') {
    const parsed = adminOrderPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid update payload.',
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    try {
      if (data.target === 'b2b') {
        if (!data.b2bId) {
          return res.status(400).json({ error: 'b2bId is required to update B2B enquiry.' });
        }
        const updates = {};
        if (data.b2bStatus) updates.status = data.b2bStatus;
        if (data.notes !== undefined) updates.notes = data.notes || null;

        const [updated] = await db
          .update(b2bEnquiriesTable)
          .set(updates)
          .where(eq(b2bEnquiriesTable.id, data.b2bId))
          .returning();

        if (!updated) {
          return res.status(404).json({ error: 'B2B enquiry not found.' });
        }
        return res.status(200).json({ ok: true, enquiry: updated });
      }

      if (!data.orderNumber) {
        return res.status(400).json({ error: 'orderNumber is required to update an order.' });
      }

      const orderUpdates = { updatedAt: new Date() };
      if (data.fulfillmentStatus) orderUpdates.fulfillmentStatus = data.fulfillmentStatus;
      if (data.paymentStatus) orderUpdates.paymentStatus = data.paymentStatus;
      if (data.courierName !== undefined) orderUpdates.courierName = data.courierName || null;
      if (data.trackingNumber !== undefined) {
        orderUpdates.trackingNumber = data.trackingNumber || null;
      }
      if (data.adminNotes !== undefined) orderUpdates.adminNotes = data.adminNotes || null;

      const [updatedOrder] = await db
        .update(ordersTable)
        .set(orderUpdates)
        .where(eq(ordersTable.orderNumber, data.orderNumber))
        .returning();

      if (!updatedOrder) {
        return res.status(404).json({ error: 'Order not found.' });
      }
      return res.status(200).json({ ok: true, order: updatedOrder });
    } catch (err) {
      console.error('[admin/orders PATCH] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to update record right now.' });
    }
  }

  res.setHeader('Allow', 'GET, PATCH');
  return res.status(405).json({ error: 'Method not allowed' });
}
