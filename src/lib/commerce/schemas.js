import { z } from 'zod';

function stripControlChars(value) {
  let result = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 32 && code !== 127) {
      result += value[i];
    }
  }
  return result;
}

/**
 * Strip ASCII control characters and angle brackets from plain-text inputs
 * to mitigate stored/reflected XSS payloads before rendering or API submission.
 * @param {string} value
 * @param {number} [maxLength=500]
 * @returns {string}
 */
export function sanitizePlainText(value, maxLength = 500) {
  if (typeof value !== 'string') return '';
  return stripControlChars(value)
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Strip unsafe characters & trim BEFORE applying `.min()`/`max()` so payloads like `"<>"`
 * cannot bypass length validation and persist empty strings into NOT NULL columns.
 */
function sanitizedString(minLen, maxLen) {
  return z.preprocess(
    (val) => (typeof val === 'string' ? sanitizePlainText(val, maxLen) : val),
    z.string().min(minLen).max(maxLen)
  );
}

/** Indian 6-digit postal PIN code (first digit 1-9). */
export const indianPincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit Indian PIN code.');

/** Normalize 10-digit Indian mobile numbers or +91/91-prefixed numbers to +91XXXXXXXXXX. */
export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s()-]/g, ''))
  .transform((val) => {
    if (val.startsWith('+91')) return val;
    if (val.startsWith('91') && val.length === 12) return `+${val}`;
    if (val.startsWith('0') && val.length === 11) return `+91${val.slice(1)}`;
    return `+91${val}`;
  })
  .refine((val) => /^\+91[6-9][0-9]{9}$/.test(val), {
    message: 'Enter a valid 10-digit Indian mobile number.',
  });

/** Optional 15-character Indian GSTIN validation. */
export const indianGstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/,
    'Enter a valid 15-character GSTIN.'
  );

export const packSizeSchema = z.enum(['100 g', '200 g', '500 g', '1 kg', '3 x 200 g']);

export const cartItemSchema = z.object({
  productId: z.string().trim().min(1).max(80),
  sku: z.string().trim().min(3).max(48),
  name: z.string().trim().min(1).max(120),
  variantLabel: packSizeSchema,
  quantity: z.number().int().min(1).max(99),
  unitPricePaise: z.number().int().nonnegative().nullable(),
  gstRatePercent: z.number().min(0).max(28).default(5),
  image: z.string().trim().min(1).max(255),
});

export const cartStorageSchema = z.object({
  version: z.literal(1),
  items: z.array(cartItemSchema).max(50),
  updatedAt: z.string(),
});

export const shippingAddressSchema = z.object({
  fullName: sanitizedString(2, 100),
  phone: indianPhoneSchema,
  line1: sanitizedString(5, 180),
  line2: z
    .string()
    .trim()
    .max(180)
    .optional()
    .nullable()
    .default('')
    .transform((v) => (v ? sanitizePlainText(v, 180) : '')),
  city: sanitizedString(2, 80),
  state: sanitizedString(2, 80),
  pincode: indianPincodeSchema,
});

export const b2bEnquirySchema = z.object({
  businessName: sanitizedString(2, 140),
  contactName: sanitizedString(2, 100),
  phone: indianPhoneSchema,
  email: z.string().trim().email('Enter a valid email address.').max(160),
  gstin: indianGstinSchema.nullish().or(z.literal('')).transform((v) => v || ''),
  productInterest: sanitizedString(2, 200),
  estimatedMonthlyKg: z.number().int().min(1).max(100000),
  notes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .default('')
    .transform((v) => (v ? sanitizePlainText(v, 1000) : '')),
  marketingConsent: z.boolean().default(false),
});

export const orderCreateRequestSchema = z.object({
  items: z
    .array(
      z.object({
        sku: z.string().trim().min(3).max(48),
        quantity: z.number().int().min(1).max(99),
      })
    )
    .min(1, 'Cart cannot be empty.')
    .max(50),
  shippingAddress: shippingAddressSchema,
  paymentMethod: z.enum(['PREPAID', 'COD']).default('PREPAID'),
});

export const orderVerifyRequestSchema = z.object({
  orderNumber: z.string().trim().min(6).max(40),
  razorpay_order_id: z.string().trim().min(6).max(80),
  razorpay_payment_id: z.string().trim().min(6).max(80),
  razorpay_signature: z.string().trim().min(16).max(160),
});
