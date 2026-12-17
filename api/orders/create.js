import { eq } from 'drizzle-orm';
import { brandInfo, comboBundles, products } from '../../src/data/products.js';
import { getDb } from '../../src/db/client.js';
import {
  orderItemsTable,
  ordersTable,
  productsTable,
  productVariantsTable,
  storeSettingsTable,
} from '../../src/db/schema.js';
import { calculateOrderTotals } from '../../src/lib/commerce/money.js';
import { sendOrderConfirmedAlerts } from '../../src/lib/commerce/notifications.js';
import {
  createOrderReceiptToken,
  generateOrderNumber,
  getRazorpayClient,
} from '../../src/lib/commerce/razorpay.js';
import { orderCreateRequestSchema } from '../../src/lib/commerce/schemas.js';

const MAX_PER_SKU_QUANTITY = 99;

function aggregateItemsBySku(requestedItems) {
  const quantities = new Map();
  for (const item of requestedItems) {
    const nextQty = (quantities.get(item.sku) || 0) + item.quantity;
    if (nextQty > MAX_PER_SKU_QUANTITY) {
      return { error: `Maximum ${MAX_PER_SKU_QUANTITY} packs allowed per SKU (${item.sku}).` };
    }
    quantities.set(item.sku, nextQty);
  }
  return {
    items: Array.from(quantities.entries()).map(([sku, quantity]) => ({ sku, quantity })),
  };
}

/**
 * Build an authoritative SKU lookup map from Postgres first, deleting any DB-deactivated
 * SKUs so fallback catalog entries cannot be ordered when disabled in Postgres.
 */
async function loadAuthoritativeSkuMap(db) {
  const skuMap = new Map();

  for (const prod of products) {
    for (const variant of prod.variants) {
      skuMap.set(variant.sku, {
        sku: variant.sku,
        productName: `${prod.name} (${variant.weightLabel})`,
        hsnCode: prod.hsnCode,
        unitPricePaise: variant.pricePaise,
        gstRatePercent: prod.gstRatePercent,
      });
    }
  }

  for (const bundle of comboBundles) {
    skuMap.set(bundle.sku, {
      sku: bundle.sku,
      productName: `${bundle.name} (${bundle.variantLabel})`,
      hsnCode: bundle.hsnCode || '091091',
      unitPricePaise: bundle.pricePaise,
      gstRatePercent: bundle.gstRatePercent,
    });
  }

  if (db) {
    const dbProducts = await db.select().from(productsTable);
    const dbVariants = await db.select().from(productVariantsTable);
    const prodById = new Map(dbProducts.map((p) => [p.id, p]));

    for (const v of dbVariants) {
      const parent = prodById.get(v.productId);
      if (parent && (!parent.isActive || !v.isActive)) {
        skuMap.delete(v.sku);
        continue;
      }
      if (parent && parent.isActive && v.isActive) {
        skuMap.set(v.sku, {
          sku: v.sku,
          productName: `${parent.name} (${v.weightLabel})`.slice(0, 160),
          hsnCode: parent.hsnCode,
          unitPricePaise: v.pricePaise,
          gstRatePercent: parent.gstRatePercent,
        });
      }
    }
  }

  return skuMap;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!req.body || typeof req.body !== 'object') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  const parsed = orderCreateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Validation failed',
      issues: parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      })),
    });
  }

  const { items: rawRequestedItems, shippingAddress, paymentMethod } = parsed.data;
  const aggregated = aggregateItemsBySku(rawRequestedItems);
  if (aggregated.error) {
    return res.status(400).json({ error: aggregated.error });
  }

  try {
    const db = getDb();
    if (!db && (process.env.VERCEL || process.env.NODE_ENV === 'production')) {
      return res.status(503).json({
        error: 'Order database is not configured.',
        code: 'DB_NOT_CONFIGURED',
      });
    }

    let razorpay = null;
    if (paymentMethod === 'PREPAID') {
      razorpay = getRazorpayClient();
      if (!razorpay) {
        return res.status(503).json({
          error:
            'Razorpay keys are not configured on the server yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel.',
          code: 'RAZORPAY_NOT_CONFIGURED',
        });
      }
    }

    const skuMap = await loadAuthoritativeSkuMap(db);
    const resolvedLines = [];

    for (const reqItem of aggregated.items) {
      const authoritative = skuMap.get(reqItem.sku);
      if (!authoritative || typeof authoritative.unitPricePaise !== 'number') {
        return res.status(400).json({
          error: `Invalid or unavailable SKU: ${reqItem.sku}`,
        });
      }
      resolvedLines.push({
        sku: authoritative.sku,
        productName: authoritative.productName.slice(0, 160),
        hsnCode: authoritative.hsnCode,
        quantity: reqItem.quantity,
        unitPricePaise: authoritative.unitPricePaise,
        gstRatePercent: authoritative.gstRatePercent,
        totalPaise: authoritative.unitPricePaise * reqItem.quantity,
      });
    }

    let freeShippingThresholdPaise = brandInfo.freeShippingThresholdPaise;
    let standardShippingPaise = brandInfo.standardShippingPaise;
    if (db) {
      try {
        const settingsRows = await db.select().from(storeSettingsTable);
        const defaultRow = Array.isArray(settingsRows)
          ? settingsRows.find((r) => r?.id === 'default')
          : null;
        if (defaultRow && typeof defaultRow.freeShippingThresholdPaise === 'number') {
          freeShippingThresholdPaise = defaultRow.freeShippingThresholdPaise;
          standardShippingPaise = defaultRow.standardShippingPaise;
        }
      } catch {
        // Fallback to static thresholds cleanly if settings lookup fails
      }
    }

    const isInterState = shippingAddress.state.trim().toLowerCase() !== 'maharashtra';
    const finalSummary = calculateOrderTotals(resolvedLines, {
      freeShippingThresholdPaise,
      standardShippingPaise,
      gstInclusive: true,
      isInterState,
    });

    const orderNumber = generateOrderNumber();
    const fullShippingAddress = [
      shippingAddress.line1,
      shippingAddress.line2,
      shippingAddress.city,
      shippingAddress.state,
      shippingAddress.pincode,
    ]
      .filter(Boolean)
      .join(', ');

    if (db) {
      await db.transaction(async (tx) => {
        const [createdOrder] = await tx
          .insert(ordersTable)
          .values({
            orderNumber,
            shippingName: shippingAddress.fullName,
            shippingPhone: shippingAddress.phone,
            shippingAddress: fullShippingAddress,
            shippingPincode: shippingAddress.pincode,
            shippingState: shippingAddress.state,
            subtotalPaise: finalSummary.subtotalPaise,
            cgstPaise: finalSummary.cgstPaise,
            sgstPaise: finalSummary.sgstPaise,
            igstPaise: finalSummary.igstPaise,
            shippingPaise: finalSummary.shippingPaise,
            totalPaise: finalSummary.grandTotalPaise,
            paymentMethod,
            paymentStatus: paymentMethod === 'COD' ? 'COD_CONFIRMED' : 'PENDING',
            fulfillmentStatus: 'UNFULFILLED',
            razorpayOrderId: null,
            notifiedAt: paymentMethod === 'COD' ? new Date() : null,
          })
          .returning({ id: ordersTable.id });

        await tx.insert(orderItemsTable).values(
          resolvedLines.map((line) => ({
            orderId: createdOrder.id,
            sku: line.sku,
            productName: line.productName,
            hsnCode: line.hsnCode,
            quantity: line.quantity,
            unitPricePaise: line.unitPricePaise,
            totalPaise: line.totalPaise,
          }))
        );
      });
    }

    let razorpayOrder = null;
    if (paymentMethod === 'PREPAID' && razorpay) {
      try {
        razorpayOrder = await razorpay.orders.create({
          amount: finalSummary.grandTotalPaise,
          currency: 'INR',
          receipt: orderNumber,
          notes: {
            orderNumber,
            pincode: shippingAddress.pincode,
            source: 'paradiesesundrycrunchy.com',
          },
        });

        if (db) {
          await db
            .update(ordersTable)
            .set({ razorpayOrderId: razorpayOrder.id })
            .where(eq(ordersTable.orderNumber, orderNumber));
        }
      } catch (rzpErr) {
        console.error('[orders/create] Razorpay order creation failed:', rzpErr?.message || rzpErr);
        if (db) {
          await db
            .update(ordersTable)
            .set({ paymentStatus: 'FAILED' })
            .where(eq(ordersTable.orderNumber, orderNumber))
            .catch(() => {});
        }
        return res.status(502).json({ error: 'Unable to reach Razorpay gateway right now.' });
      }
    }

    if (paymentMethod === 'COD') {
      await sendOrderConfirmedAlerts({
        db,
        order: {
          orderNumber,
          shippingName: shippingAddress.fullName,
          shippingPhone: shippingAddress.phone,
          shippingAddress: fullShippingAddress,
          paymentMethod: 'COD',
          paymentStatus: 'COD_CONFIRMED',
          totalPaise: finalSummary.grandTotalPaise,
          items: resolvedLines,
        },
      }).catch((err) => {
        console.warn('[orders/create] Alert notification skipped:', err?.message || err);
      });
    }

    return res.status(201).json({
      ok: true,
      orderNumber,
      receiptToken: createOrderReceiptToken(orderNumber),
      paymentMethod,
      paymentStatus: paymentMethod === 'COD' ? 'COD_CONFIRMED' : 'PENDING',
      totals: {
        subtotalPaise: finalSummary.subtotalPaise,
        cgstPaise: finalSummary.cgstPaise,
        sgstPaise: finalSummary.sgstPaise,
        igstPaise: finalSummary.igstPaise,
        shippingPaise: finalSummary.shippingPaise,
        totalPaise: finalSummary.grandTotalPaise,
      },
      razorpay: razorpayOrder
        ? {
            keyId: process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID,
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
          }
        : null,
    });
  } catch (err) {
    console.error('[orders/create] Unexpected failure:', err?.message || err);
    return res.status(500).json({ error: 'Unable to create order right now.' });
  }
}
