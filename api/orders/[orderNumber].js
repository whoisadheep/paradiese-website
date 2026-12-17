import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { ordersTable } from '../../src/db/schema.js';
import { getAdminSession } from '../../src/lib/commerce/adminAuth.js';
import { verifyOrderReceiptToken } from '../../src/lib/commerce/razorpay.js';

const ORDER_NUMBER_REGEX = /^PRD-\d{8}-[A-F0-9]{6,12}$/;
const PHONE_LAST4_REGEX = /^\d{4}$/;
const PINCODE_REGEX = /^[1-9]\d{5}$/;

function getQueryParams(req) {
  const fromQuery = req.query && typeof req.query === 'object' ? { ...req.query } : {};
  if (typeof req.url === 'string') {
    const parsed = new URL(req.url, 'http://localhost');
    for (const [k, v] of parsed.searchParams.entries()) {
      if (fromQuery[k] === undefined) fromQuery[k] = v;
    }
  }
  return fromQuery;
}

function safeEqualDigits(expectedDigits, providedDigits) {
  if (!expectedDigits || !providedDigits) return false;
  const a = Buffer.from(String(expectedDigits), 'utf8');
  const b = Buffer.from(String(providedDigits), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Ownership-gated non-PII order status lookup for /orders/:orderNumber.
 * Requires either a valid HMAC receipt token (`?token=`), matching delivery PIN
 * or recipient phone last-4 digits (`?verify=`), or an authenticated admin session.
 */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const query = getQueryParams(req);
  const orderNumber = typeof query.orderNumber === 'string' ? query.orderNumber.trim() : '';
  if (!ORDER_NUMBER_REGEX.test(orderNumber)) {
    return res.status(400).json({ error: 'Invalid order number format.' });
  }

  const isAdmin = Boolean(getAdminSession(req));
  const rawToken = typeof query.token === 'string' ? query.token.trim() : '';
  const hasValidToken = verifyOrderReceiptToken(orderNumber, rawToken);
  const rawVerify = typeof query.verify === 'string' ? query.verify.replace(/\D/g, '') : '';

  // Reject unauthenticated requests before querying DB so attackers cannot enumerate order numbers
  if (!isAdmin && !hasValidToken) {
    if (!rawVerify) {
      return res.status(401).json({
        error: 'Verification required. Enter your delivery PIN code or last 4 digits of your mobile number.',
        requiresVerification: true,
      });
    }
    if (!PHONE_LAST4_REGEX.test(rawVerify) && !PINCODE_REGEX.test(rawVerify)) {
      return res.status(400).json({
        error: 'Enter a valid 6-digit delivery PIN code or 4-digit mobile suffix.',
        requiresVerification: true,
      });
    }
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
        shippingPincode: ordersTable.shippingPincode,
        shippingPhone: ordersTable.shippingPhone,
        courierName: ordersTable.courierName,
        trackingNumber: ordersTable.trackingNumber,
        createdAt: ordersTable.createdAt,
      })
      .from(ordersTable)
      .where(eq(ordersTable.orderNumber, orderNumber))
      .limit(1);

    if (!row) {
      return res.status(404).json({
        error: 'No matching order found for those details.',
        requiresVerification: !isAdmin && !hasValidToken,
      });
    }

    if (!isAdmin && !hasValidToken) {
      const phoneLast4 = String(row.shippingPhone || '')
        .replace(/\D/g, '')
        .slice(-4);
      const pinDigits = String(row.shippingPincode || '').replace(/\D/g, '');
      const matchesVerify =
        (PHONE_LAST4_REGEX.test(rawVerify) && safeEqualDigits(phoneLast4, rawVerify)) ||
        (PINCODE_REGEX.test(rawVerify) && safeEqualDigits(pinDigits, rawVerify));

      // Identical 404 response as missing order prevents order existence probing
      if (!matchesVerify) {
        return res.status(404).json({
          error: 'No matching order found for those details.',
          requiresVerification: true,
        });
      }
    }

    return res.status(200).json({
      ok: true,
      order: {
        orderNumber: row.orderNumber,
        paymentMethod: row.paymentMethod,
        paymentStatus: row.paymentStatus,
        fulfillmentStatus: row.fulfillmentStatus,
        shippingState: row.shippingState,
        courierName: row.courierName || null,
        trackingNumber: row.trackingNumber || null,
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
