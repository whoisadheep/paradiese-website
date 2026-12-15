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

export const adminOrderPatchSchema = z.object({
  target: z.enum(['order', 'b2b']).default('order'),
  orderNumber: z.string().trim().min(6).max(40).optional(),
  b2bId: z.number().int().positive().optional(),
  fulfillmentStatus: z
    .enum(['UNFULFILLED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'])
    .optional(),
  paymentStatus: z.enum(['PENDING', 'PAID', 'COD_CONFIRMED', 'FAILED']).optional(),
  courierName: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizePlainText(v, 80) : '')),
  trackingNumber: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizePlainText(v, 80) : '')),
  adminNotes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizePlainText(v, 500) : '')),
  b2bStatus: z.enum(['NEW', 'CONTACTED', 'QUOTED', 'WON', 'CLOSED']).optional(),
  notes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .transform((v) => (v ? sanitizePlainText(v, 1000) : '')),
});

const safeAssetUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine(
    (val) =>
      val.startsWith('/images/') ||
      val.startsWith('https://'),
    'Product image must be a verified HTTPS or site /images/ URL.'
  );

export const adminCatalogPatchSchema = z.object({
  productId: z.string().trim().min(1).max(80).optional(),
  productName: sanitizedString(2, 160).optional(),
  tagline: sanitizedString(2, 160).optional(),
  description: sanitizedString(5, 2000).optional(),
  image: safeAssetUrlSchema.optional(),
  posterImage: safeAssetUrlSchema.optional(),
  isActive: z.boolean().optional(),
  b2bEnabled: z.boolean().optional(),
  variants: z
    .array(
      z.object({
        sku: z.string().trim().min(3).max(48),
        pricePaise: z.number().int().positive().max(10000000),
        mrpPaise: z.number().int().positive().max(10000000),
        isActive: z.boolean(),
        qtyAvailable: z.number().int().min(0).max(100000).optional(),
        batchCode: sanitizedString(2, 48).optional(),
        expiresAt: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}/, 'Expiry date must be YYYY-MM-DD')
          .optional(),
        manufacturedAt: z
          .string()
          .trim()
          .regex(/^\d{4}-\d{2}-\d{2}/, 'Manufactured date must be YYYY-MM-DD')
          .optional(),
      })
    )
    .optional(),
});

export const storeSettingsUpdateSchema = z.object({
  announcementEnabled: z.boolean(),
  announcementText: sanitizedString(4, 220),
  freeShippingThresholdPaise: z.number().int().min(0).max(5000000),
  standardShippingPaise: z.number().int().min(0).max(500000),
  supportWhatsapp: z
    .string()
    .trim()
    .regex(/^[0-9]{10,15}$/, 'Enter digits with country code (e.g. 919920329133).'),
  supportEmail: z.string().trim().email().max(160),
  showGstin: z.boolean(),
  gstin: indianGstinSchema.or(z.literal('')).default(''),
  heroBannerNote: sanitizedString(4, 160),
  maintenanceMode: z.boolean(),
});

export const adminImageUploadSchema = z.object({
  fileName: sanitizedString(1, 120).optional().default('product.webp'),
  mimeType: z.enum(['image/webp', 'image/jpeg', 'image/png']),
  // ~2.8MB base64 covers 2MB decoded image cleanly inside Vercel body limits
  base64Data: z.string().min(16).max(3_200_000),
});

export const adminAiAutofillSchema = z.object({
  mimeType: z.enum(['image/webp', 'image/jpeg', 'image/png']),
  base64Data: z.string().min(16).max(3_200_000),
  hintName: sanitizedString(0, 120).optional().default(''),
});

export const adminCreateProductSchema = z.object({
  name: sanitizedString(2, 160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug may only contain lowercase letters, numbers, and hyphens.')
    .max(80)
    .optional(),
  skuPrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{2,16}$/, 'SKU prefix must be 2–16 uppercase letters/numbers.')
    .optional(),
  filterCategory: z.enum(['vegetable', 'spice', 'superfood']),
  category: sanitizedString(2, 80),
  hsnCode: z.string().trim().regex(/^[0-9]{4,10}$/, 'Enter valid 4–10 digit HSN code.'),
  gstRatePercent: z.number().int().min(0).max(28).default(5),
  shelfLifeMonths: z.number().int().min(1).max(60).default(12),
  tagline: sanitizedString(4, 160),
  description: sanitizedString(10, 2000),
  ingredients: sanitizedString(2, 400).optional().default('100% Pure Dehydrated Produce'),
  storage: sanitizedString(2, 300)
    .optional()
    .default('Store in a cool, dry place away from moisture; reseal pouch tightly.'),
  sensoryNote: z.preprocess(
    (v) => (typeof v === 'string' ? sanitizePlainText(v, 240) : ''),
    z.string().max(240).default('')
  ),
  badge: z.preprocess(
    (v) => (typeof v === 'string' ? sanitizePlainText(v, 60) : ''),
    z.string().max(60).default('')
  ),
  applications: z
    .array(sanitizedString(1, 60))
    .max(10)
    .optional()
    .default(['Curries', 'Seasoning', 'Everyday Cooking']),
  image: safeAssetUrlSchema,
  posterImage: safeAssetUrlSchema.optional(),
  b2bEnabled: z.boolean().default(true),
  isActive: z.boolean().default(true),
  variants: z
    .array(
      z.object({
        weightLabel: sanitizedString(2, 24),
        weightGrams: z.number().int().min(10).max(50000),
        pricePaise: z.number().int().min(100).max(10_000_000),
        mrpPaise: z.number().int().min(100).max(10_000_000),
        qtyAvailable: z.number().int().min(0).max(100_000).default(100),
        b2bMinQty: z.number().int().min(1).max(1000).default(5),
        isActive: z.boolean().default(true),
      })
    )
    .min(1)
    .max(6),
});
