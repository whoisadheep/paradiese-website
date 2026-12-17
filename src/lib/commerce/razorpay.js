import crypto from 'node:crypto';
import Razorpay from 'razorpay';

/**
 * Constant-time hex signature comparison to mitigate timing side-channel attacks.
 */
function safeCompareHex(expectedHex, providedHex) {
  if (typeof expectedHex !== 'string' || typeof providedHex !== 'string') {
    return false;
  }
  const normalizedProvided = providedHex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(normalizedProvided)) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const providedBuf = Buffer.from(normalizedProvided, 'hex');
  if (expectedBuf.length !== providedBuf.length || expectedBuf.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Instantiate the server-only Razorpay SDK client when keys are configured.
 * Supports both RAZORPAY_KEY_ID and VITE_RAZORPAY_KEY_ID for key_id convenience.
 */
export function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return null;
  }
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

/**
 * Verify Razorpay standard checkout callback signature:
 * HMAC-SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export function verifyRazorpayPaymentSignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  secret = process.env.RAZORPAY_KEY_SECRET,
}) {
  if (!secret || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  return safeCompareHex(expected, razorpaySignature);
}

/**
 * Verify Razorpay webhook signature (`x-razorpay-signature`) against the untouched raw body.
 * Supports optional RAZORPAY_WEBHOOK_SECRET_PREVIOUS during 24h key rotation.
 */
export function verifyRazorpayWebhookSignature({
  rawBody,
  signature,
  secret = process.env.RAZORPAY_WEBHOOK_SECRET,
  previousSecret = process.env.RAZORPAY_WEBHOOK_SECRET_PREVIOUS,
}) {
  if (!secret || !rawBody || !signature) {
    return false;
  }

  const checkWithSecret = (sec) => {
    const expected = crypto.createHmac('sha256', sec).update(rawBody).digest('hex');
    return safeCompareHex(expected, signature);
  };

  if (checkWithSecret(secret)) return true;
  if (previousSecret && checkWithSecret(previousSecret)) return true;
  return false;
}

/**
 * Compute SHA-256 hex digest for webhook payload auditing.
 */
export function sha256Hex(rawBody) {
  return crypto.createHash('sha256').update(rawBody).digest('hex');
}

function getOrderReceiptSecret() {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.ADMIN_PASSWORD ||
    '';
  if (raw) {
    return crypto
      .createHmac('sha256', 'paradiese-receipt-key-v1')
      .update(raw)
      .digest('hex');
  }
  if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    return null;
  }
  return 'paradiese-local-dev-receipt-secret-v1';
}

/**
 * Generate a 40-bit CSPRNG order reference (PRD-YYYYMMDD-XXXXXXXXXX).
 */
export function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `PRD-${datePart}-${randomPart}`;
}

/**
 * Mint an order-bound HMAC-SHA256 receipt token so /orders/:orderNumber refreshes remain private.
 * @param {string} orderNumber
 * @returns {string | null}
 */
export function createOrderReceiptToken(orderNumber) {
  const secret = getOrderReceiptSecret();
  if (!secret || typeof orderNumber !== 'string' || !orderNumber.trim()) {
    return null;
  }
  return crypto
    .createHmac('sha256', secret)
    .update(`paradiese-order-receipt-v1:${orderNumber.trim()}`)
    .digest('base64url')
    .slice(0, 24);
}

/**
 * Constant-time verification of an order receipt token.
 * @param {string} orderNumber
 * @param {string | null | undefined} candidateToken
 * @returns {boolean}
 */
export function verifyOrderReceiptToken(orderNumber, candidateToken) {
  if (typeof candidateToken !== 'string' || !candidateToken.trim()) {
    return false;
  }
  const expected = createOrderReceiptToken(orderNumber);
  if (!expected) return false;
  const expectedBuf = Buffer.from(expected, 'utf8');
  const candidateBuf = Buffer.from(candidateToken.trim(), 'utf8');
  if (expectedBuf.length !== candidateBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, candidateBuf);
}
