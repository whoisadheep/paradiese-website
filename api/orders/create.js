import { brandInfo, comboBundles, products } from '../../src/data/products.js';
import { getDb } from '../../src/db/client.js';
import { orderItemsTable, ordersTable, productsTable, productVariantsTable } from '../../src/db/schema.js';
import { calculateCartSummary } from '../../src/lib/commerce/money.js';
import { generateOrderNumber, getRazorpayClient } from '../../src/lib/commerce/razorpay.js';
import { orderCreateRequestSchema } from '../../src/lib/commerce/schemas.js';

/**
 * Build an authoritative SKU lookup map from Postgres first, merged with
 * combo bundles and fallback catalog when DB isn't attached.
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
      hsnCode: '091091',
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
      if (parent && parent.isActive && v.isActive) {
        skuMap.set(v.sku, {
          sku: v.sku,
          productName: `${parent.name} (${v.weightLabel})`,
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

  const { items: requestedItems, shippingAddress, paymentMethod } = parsed.data;

  try {
    const db = getDb();
    const skuMap = await loadAuthoritativeSkuMap(db);

    const resolvedLines = [];
    for (const reqItem of requestedItems) {
      const authoritative = skuMap.get(reqItem.sku);
      if (!authoritative || typeof authoritative.unitPricePaise !== 'number') {
        return res.status(400).json({
          error: `Invalid or unavailable SKU: ${reqItem.sku}`,
        });
      }
      resolvedLines.push({
        sku: authoritative.sku,
        productName: authoritative.productName,
        hsnCode: authoritative.hsnCode,
        quantity: reqItem.quantity,
        unitPricePaise: authoritative.unitPricePaise,
        gstRatePercent: authoritative.gstRatePercent,
        totalPaise: authoritative.unitPricePaise * reqItem.quantity,
      });
    }

    // Intra-state (Maharashtra) uses CGST + SGST; inter-state uses IGST
    const isInterState = shippingAddress.state.trim().toLowerCase() !== 'maharashtra';
    const preliminary = calculateCartSummary(resolvedLines, {
      shippingPaise: 0,
      gstInclusive: true,
      isInterState,
    });

    const shippingPaise =
      preliminary.subtotalPaise >= brandInfo.freeShippingThresholdPaise
        ? 0
        : brandInfo.standardShippingPaise;

    const finalSummary = calculateCartSummary(resolvedLines, {
      shippingPaise,
      gstInclusive: true,
      isInterState,
    });

    const orderNumber = generateOrderNumber();
    let razorpayOrder = null;

    if (paymentMethod === 'PREPAID') {
      const razorpay = getRazorpayClient();
      if (!razorpay) {
        return res.status(503).json({
          error:
            'Razorpay keys are not configured on the server yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Vercel.',
          code: 'RAZORPAY_NOT_CONFIGURED',
        });
      }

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
    }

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
      const [createdOrder] = await db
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
          razorpayOrderId: razorpayOrder?.id || null,
        })
        .returning({ id: ordersTable.id });

      await db.insert(orderItemsTable).values(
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
    }

    return res.status(201).json({
      ok: true,
      orderNumber,
      paymentMethod,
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
  } catch {
    return res.status(500).json({ error: 'Unable to create order right now.' });
  }
}
