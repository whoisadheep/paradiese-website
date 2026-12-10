import { eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import { ordersTable, webhookEventsTable } from '../../src/db/schema.js';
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

export async function readRawBody(req) {
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody;
  if (typeof req.rawBody === 'string') return Buffer.from(req.rawBody, 'utf8');
  if (typeof req.body === 'string') return Buffer.from(req.body, 'utf8');

  if (typeof req.on === 'function') {
    return new Promise((resolve, reject) => {
      const chunks = [];
      let totalBytes = 0;
      req.on('data', (chunk) => {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > MAX_WEBHOOK_BYTES) {
          reject(new Error('Webhook payload exceeded 64 KB cap.'));
          return;
        }
        chunks.push(buf);
      });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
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
  } catch {
    return res.status(413).json({ error: 'Payload too large.' });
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

  const eventId =
    req.headers?.['x-razorpay-event-id'] ||
    `${event?.event || 'unknown'}:${razorpayPaymentId || razorpayOrderId || sha256Hex(rawBuffer).slice(0, 16)}`;

  try {
    const db = getDb();
    if (db) {
      // Idempotency guard: return 200 immediately if this Razorpay event was already processed
      const existing = await db
        .select({ id: webhookEventsTable.id })
        .from(webhookEventsTable)
        .where(eq(webhookEventsTable.eventId, eventId))
        .limit(1);

      if (existing.length > 0) {
        return res.status(200).json({ status: 'ok', duplicate: true });
      }

      await db
        .insert(webhookEventsTable)
        .values({
          provider: 'razorpay',
          eventId,
          signatureVerified: true,
          payloadHash: sha256Hex(rawBuffer),
        })
        .onConflictDoNothing();

      if (razorpayOrderId) {
        if (event.event === 'payment.captured' || event.event === 'order.paid') {
          await db
            .update(ordersTable)
            .set({
              paymentStatus: 'PAID',
              ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
            })
            .where(eq(ordersTable.razorpayOrderId, razorpayOrderId));
        } else if (event.event === 'payment.failed') {
          await db
            .update(ordersTable)
            .set({ paymentStatus: 'FAILED' })
            .where(eq(ordersTable.razorpayOrderId, razorpayOrderId));
        }
      }
    }

    return res.status(200).json({ status: 'ok', event: event?.event || 'unknown' });
  } catch {
    return res.status(500).json({ error: 'Webhook processing error.' });
  }
}
