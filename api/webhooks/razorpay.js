import { and, eq, ne } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { ordersTable, webhookEventsTable } from '../../src/db/schema.js';
import { claimAndNotifyPrepaidOrder } from '../../src/lib/commerce/notifications.js';
import {
  sha256Hex,
  verifyRazorpayWebhookSignature,
} from '../../src/lib/commerce/razorpay.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

const MAX_WEBHOOK_BYTES = 64 * 1024;
const STREAM_READ_TIMEOUT_MS = 5000;

export async function readRawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (typeof req.rawBody === 'string') return Buffer.from(req.rawBody, 'utf8');
  if (Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');

  // Guard against runtimes that already consumed the IncomingMessage stream before invoking handler
  if (req.readableEnded || req.complete) {
    if (req.body && typeof req.body === 'object') {
      return Buffer.from(JSON.stringify(req.body), 'utf8');
    }
    return Buffer.alloc(0);
  }

  if (typeof req.on === 'function') {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let totalBytes = 0;
      const timer = setTimeout(() => {
        reject(new Error('Webhook stream read timed out.'));
      }, STREAM_READ_TIMEOUT_MS);

      req.on('data', (chunk) => {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > MAX_WEBHOOK_BYTES) {
          clearTimeout(timer);
          reject(new Error('Webhook payload exceeded 64 KB cap.'));
          return;
        }
        chunks.push(buf);
      });
      req.on('end', () => {
        clearTimeout(timer);
        resolve(Buffer.concat(chunks));
      });
      req.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  return Buffer.alloc(0);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let rawBuffer;
  try {
    rawBuffer = await readRawBody(req);
  } catch (err) {
    const status = err?.message?.includes('64 KB') ? 413 : 408;
    return res.status(status).json({ error: err?.message || 'Unable to read webhook body.' });
  }

  const signature = req.headers?.['x-razorpay-signature'];
  const isValid = verifyRazorpayWebhookSignature({
    rawBody: rawBuffer,
    signature,
  });

  if (!isValid) {
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  let event;
  try {
    event = JSON.parse(rawBuffer.toString('utf8'));
  } catch {
    return res.status(400).json({ error: 'Malformed JSON webhook body.' });
  }

  const paymentEntity = event?.payload?.payment?.entity;
  const orderEntity = event?.payload?.order?.entity;
  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id || null;
  const razorpayPaymentId = paymentEntity?.id || null;
  const eventAmountPaise = paymentEntity?.amount ?? orderEntity?.amount ?? null;
  const eventCurrency = paymentEntity?.currency || orderEntity?.currency || 'INR';

  const rawEventId =
    req.headers?.['x-razorpay-event-id'] ||
    `${event?.event || 'unknown'}:${razorpayPaymentId || razorpayOrderId || sha256Hex(rawBuffer).slice(0, 16)}`;
  const eventId = String(rawEventId).slice(0, 128);

  try {
    const db = getDb();
    if (!db && (process.env.VERCEL || process.env.NODE_ENV === 'production')) {
      return res.status(503).json({ error: 'Database unavailable for webhook processing.' });
    }

    if (db) {
      const outcome = await db.transaction(async (tx) => {
        // Atomic idempotency claim: ON CONFLICT DO NOTHING + RETURNING eliminates TOCTOU race
        const inserted = await tx
          .insert(webhookEventsTable)
          .values({
            provider: 'razorpay',
            eventId,
            signatureVerified: true,
            payloadHash: sha256Hex(rawBuffer),
          })
          .onConflictDoNothing()
          .returning({ id: webhookEventsTable.id });

        if (!inserted || inserted.length === 0) {
          return { duplicate: true };
        }

        let paidRazorpayOrderId = null;

        if (razorpayOrderId) {
          if (event.event === 'payment.captured' || event.event === 'order.paid') {
            const [orderRow] = await tx
              .select({
                id: ordersTable.id,
                totalPaise: ordersTable.totalPaise,
              })
              .from(ordersTable)
              .where(eq(ordersTable.razorpayOrderId, razorpayOrderId))
              .limit(1);

            if (
              orderRow &&
              eventCurrency === 'INR' &&
              (eventAmountPaise === null || eventAmountPaise === orderRow.totalPaise)
            ) {
              await tx
                .update(ordersTable)
                .set({
                  paymentStatus: 'PAID',
                  ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
                })
                .where(eq(ordersTable.id, orderRow.id));
              paidRazorpayOrderId = razorpayOrderId;
            }
          } else if (event.event === 'payment.failed') {
            await tx
              .update(ordersTable)
              .set({ paymentStatus: 'FAILED' })
              .where(
                and(
                  eq(ordersTable.razorpayOrderId, razorpayOrderId),
                  ne(ordersTable.paymentStatus, 'PAID')
                )
              );
          }
        }

        return { duplicate: false, paidRazorpayOrderId };
      });

      if (outcome?.duplicate) {
        return res.status(200).json({ status: 'ok', duplicate: true });
      }

      if (outcome?.paidRazorpayOrderId) {
        await claimAndNotifyPrepaidOrder(db, {
          razorpayOrderId: outcome.paidRazorpayOrderId,
        }).catch(() => {});
      }
    }

    return res.status(200).json({ status: 'ok', event: event?.event || 'unknown' });
  } catch (err) {
    console.error('[webhooks/razorpay] Processing failed:', err?.message || err);
    return res.status(500).json({ error: 'Webhook processing error.' });
  }
}
