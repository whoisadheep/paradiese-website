import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  jsonb,
} from 'drizzle-orm/pg-core';

export const productsTable = pgTable('products', {
  id: varchar('id', { length: 80 }).primaryKey(),
  slug: varchar('slug', { length: 80 }).notNull().unique(),
  skuPrefix: varchar('sku_prefix', { length: 32 }).notNull().unique(),
  name: varchar('name', { length: 160 }).notNull(),
  category: varchar('category', { length: 80 }).notNull(),
  filterCategory: varchar('filter_category', { length: 40 }).notNull(),
  hsnCode: varchar('hsn_code', { length: 12 }).notNull(),
  gstRatePercent: integer('gst_rate_percent').notNull().default(5),
  shelfLifeMonths: integer('shelf_life_months').notNull().default(12),
  tagline: varchar('tagline', { length: 160 }).notNull(),
  description: text('description').notNull(),
  image: varchar('image', { length: 255 }).notNull(),
  posterImage: varchar('poster_image', { length: 255 }).notNull(),
  ingredients: text('ingredients'),
  storage: text('storage'),
  sensoryNote: varchar('sensory_note', { length: 240 }),
  badge: varchar('badge', { length: 60 }),
  applicationsJson: jsonb('applications_json'),
  b2bEnabled: boolean('b2b_enabled').notNull().default(true),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const productVariantsTable = pgTable('product_variants', {
  id: serial('id').primaryKey(),
  productId: varchar('product_id', { length: 80 })
    .notNull()
    .references(() => productsTable.id, { onDelete: 'cascade' }),
  sku: varchar('sku', { length: 48 }).notNull().unique(),
  weightLabel: varchar('weight_label', { length: 24 }).notNull(),
  weightGrams: integer('weight_grams').notNull(),
  pricePaise: integer('price_paise').notNull(),
  mrpPaise: integer('mrp_paise').notNull(),
  b2bMinQty: integer('b2b_min_qty').notNull().default(5),
  isActive: boolean('is_active').notNull().default(true),
});

export const inventoryBatchesTable = pgTable(
  'inventory_batches',
  {
    id: serial('id').primaryKey(),
    variantId: integer('variant_id')
      .notNull()
      .references(() => productVariantsTable.id, { onDelete: 'cascade' }),
    batchCode: varchar('batch_code', { length: 48 }).notNull(),
    manufacturedAt: timestamp('manufactured_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    qtyAvailable: integer('qty_available').notNull().default(0),
    qtyReserved: integer('qty_reserved').notNull().default(0),
  },
  (table) => [uniqueIndex('idx_variant_batch').on(table.variantId, table.batchCode)]
);

export const customersTable = pgTable('customers', {
  id: serial('id').primaryKey(),
  authUserId: varchar('auth_user_id', { length: 128 }).unique(),
  fullName: varchar('full_name', { length: 120 }).notNull(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  phone: varchar('phone', { length: 20 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const ordersTable = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: varchar('order_number', { length: 40 }).notNull().unique(),
  customerId: integer('customer_id').references(() => customersTable.id),
  shippingName: varchar('shipping_name', { length: 120 }).notNull(),
  shippingPhone: varchar('shipping_phone', { length: 20 }).notNull(),
  shippingAddress: text('shipping_address').notNull(),
  shippingPincode: varchar('shipping_pincode', { length: 10 }).notNull(),
  shippingState: varchar('shipping_state', { length: 80 }).notNull(),
  subtotalPaise: integer('subtotal_paise').notNull(),
  cgstPaise: integer('cgst_paise').notNull().default(0),
  sgstPaise: integer('sgst_paise').notNull().default(0),
  igstPaise: integer('igst_paise').notNull().default(0),
  shippingPaise: integer('shipping_paise').notNull().default(0),
  totalPaise: integer('total_paise').notNull(),
  paymentMethod: varchar('payment_method', { length: 24 }).notNull().default('PREPAID'),
  paymentStatus: varchar('payment_status', { length: 24 }).notNull().default('PENDING'),
  fulfillmentStatus: varchar('fulfillment_status', { length: 32 }).notNull().default('UNFULFILLED'),
  razorpayOrderId: varchar('razorpay_order_id', { length: 80 }),
  razorpayPaymentId: varchar('razorpay_payment_id', { length: 80 }),
  courierName: varchar('courier_name', { length: 80 }),
  trackingNumber: varchar('tracking_number', { length: 80 }),
  adminNotes: text('admin_notes'),
  notifiedAt: timestamp('notified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const orderItemsTable = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .notNull()
    .references(() => ordersTable.id, { onDelete: 'cascade' }),
  sku: varchar('sku', { length: 48 }).notNull(),
  productName: varchar('product_name', { length: 160 }).notNull(),
  hsnCode: varchar('hsn_code', { length: 12 }).notNull(),
  quantity: integer('quantity').notNull(),
  unitPricePaise: integer('unit_price_paise').notNull(),
  totalPaise: integer('total_paise').notNull(),
});

export const webhookEventsTable = pgTable(
  'webhook_events',
  {
    id: serial('id').primaryKey(),
    provider: varchar('provider', { length: 32 }).notNull(),
    eventId: varchar('event_id', { length: 128 }).notNull(),
    signatureVerified: boolean('signature_verified').notNull().default(false),
    payloadHash: varchar('payload_hash', { length: 64 }).notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('idx_provider_event').on(table.provider, table.eventId)]
);

export const b2bEnquiriesTable = pgTable('b2b_enquiries', {
  id: serial('id').primaryKey(),
  businessName: varchar('business_name', { length: 160 }).notNull(),
  contactName: varchar('contact_name', { length: 120 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  email: varchar('email', { length: 160 }).notNull(),
  gstin: varchar('gstin', { length: 20 }),
  productInterest: varchar('product_interest', { length: 220 }).notNull(),
  estimatedMonthlyKg: integer('estimated_monthly_kg').notNull(),
  notes: text('notes'),
  marketingConsent: boolean('marketing_consent').notNull().default(false),
  status: varchar('status', { length: 32 }).notNull().default('NEW'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const storeSettingsTable = pgTable('store_settings', {
  id: varchar('id', { length: 32 }).primaryKey(),
  announcementEnabled: boolean('announcement_enabled').notNull().default(true),
  announcementText: varchar('announcement_text', { length: 220 }).notNull(),
  freeShippingThresholdPaise: integer('free_shipping_threshold_paise').notNull().default(99900),
  standardShippingPaise: integer('standard_shipping_paise').notNull().default(6000),
  supportWhatsapp: varchar('support_whatsapp', { length: 24 }).notNull(),
  supportEmail: varchar('support_email', { length: 160 }).notNull(),
  showGstin: boolean('show_gstin').notNull().default(false),
  gstin: varchar('gstin', { length: 24 }).notNull(),
  heroBannerNote: varchar('hero_banner_note', { length: 160 }).notNull(),
  maintenanceMode: boolean('maintenance_mode').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});
