import crypto from 'node:crypto';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comboBundles, products } from '../../src/data/products';
import { CartProvider } from '../../src/context/CartContext';
import {
  createOrderReceiptToken,
  generateOrderNumber,
  verifyOrderReceiptToken,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../src/lib/commerce/razorpay';
import createOrderHandler from '../../api/orders/create';
import getOrderHandler from '../../api/orders/[orderNumber]';
import verifyOrderHandler from '../../api/orders/verify';
import webhookHandler, { readRawBody } from '../../api/webhooks/razorpay';
import CheckoutPage from '../../src/pages/CheckoutPage';
import OrderSuccessPage from '../../src/pages/OrderSuccessPage';
import PolicyPage from '../../src/pages/PolicyPage';
import ShopPage from '../../src/pages/ShopPage';
import Footer from '../../src/components/Footer';
import CartDrawer from '../../src/components/CartDrawer';
import { shippingAddressSchema } from '../../src/lib/commerce/schemas';
import { calculateOrderTotals } from '../../src/lib/commerce/money';

vi.mock('lenis/react', () => ({
  useLenis: () => null,
}));

let mockDb = null;
vi.mock('../../src/db/client.js', () => ({
  getDb: () => mockDb,
}));

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Razorpay Cryptographic Signature Verification', () => {
  const secret = 'rzp_test_secret_paradiese_12345';

  it('verifies valid checkout payment signature and rejects 1-byte tampering', () => {
    const orderId = 'order_Test123456';
    const paymentId = 'pay_Test987654';
    const validSig = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
        secret,
      })
    ).toBe(true);

    // Tamper 1 hex nibble
    const flippedFirstChar = validSig[0] === 'a' ? 'b' : 'a';
    const tamperedSig = `${flippedFirstChar}${validSig.slice(1)}`;
    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: tamperedSig,
        secret,
      })
    ).toBe(false);

    // Non-hex / wrong length
    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: 'not-a-valid-hex-signature',
        secret,
      })
    ).toBe(false);
  });

  it('verifies raw-body webhook signatures and supports secret rotation fallback', () => {
    const rawBody = Buffer.from('{"event":"payment.captured","payload":{}}', 'utf8');
    const oldSecret = 'whsec_old_rotated_secret';
    const newSecret = 'whsec_new_active_secret';

    const oldSigned = crypto.createHmac('sha256', oldSecret).update(rawBody).digest('hex');

    // Fails without previousSecret
    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signature: oldSigned,
        secret: newSecret,
      })
    ).toBe(false);

    // Passes when previousSecret is configured
    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signature: oldSigned,
        secret: newSecret,
        previousSecret: oldSecret,
      })
    ).toBe(true);

    // Fails if a single byte in raw body changes
    const alteredBody = Buffer.from('{"event":"payment.captured", "payload":{}}', 'utf8');
    expect(
      verifyRazorpayWebhookSignature({
        rawBody: alteredBody,
        signature: oldSigned,
        secret: oldSecret,
      })
    ).toBe(false);
  });

  it('generates readable high-entropy PRD-YYYYMMDD-XXXXXXXXXX order numbers and validates receipt HMAC tokens', () => {
    const orderNo = generateOrderNumber();
    expect(orderNo).toMatch(/^PRD-\d{8}-[A-F0-9]{10}$/);

    const token = createOrderReceiptToken(orderNo);
    expect(token).toBeTruthy();
    expect(verifyOrderReceiptToken(orderNo, token)).toBe(true);
    expect(verifyOrderReceiptToken('PRD-20261217-DEADBEEF00', token)).toBe(false);
    expect(verifyOrderReceiptToken(orderNo, 'tampered-token')).toBe(false);
  });
});

describe('Server Order Creation, Verify & Webhook Handlers', () => {
  const originalKeyId = process.env.RAZORPAY_KEY_ID;
  const originalViteKeyId = process.env.VITE_RAZORPAY_KEY_ID;
  const originalSecret = process.env.RAZORPAY_KEY_SECRET;
  const originalWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  beforeEach(() => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.VITE_RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });

  afterEach(() => {
    process.env.RAZORPAY_KEY_ID = originalKeyId;
    process.env.VITE_RAZORPAY_KEY_ID = originalViteKeyId;
    process.env.RAZORPAY_KEY_SECRET = originalSecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = originalWebhookSecret;
  });

  const validAddress = {
    fullName: 'Adheep Sharma',
    phone: '9920329133',
    line1: 'House 100, Gurudev Shopping Plaza',
    line2: 'Mandai Road',
    city: 'Bhiwandi',
    state: 'Maharashtra',
    pincode: '421302',
  };

  it('rejects unknown SKUs with 400 and returns 503 RAZORPAY_NOT_CONFIGURED on PREPAID without keys', async () => {
    const badRes = createMockRes();
    await createOrderHandler(
      {
        method: 'POST',
        body: {
          items: [{ sku: 'FAKE-TAMPER-SKU', quantity: 1 }],
          shippingAddress: validAddress,
          paymentMethod: 'COD',
        },
      },
      badRes
    );
    expect(badRes.statusCode).toBe(400);
    expect(badRes.body.error).toMatch(/Invalid or unavailable SKU/i);

    const noKeyRes = createMockRes();
    await createOrderHandler(
      {
        method: 'POST',
        body: {
          items: [{ sku: products[0].variants[0].sku, quantity: 1 }],
          shippingAddress: validAddress,
          paymentMethod: 'PREPAID',
        },
      },
      noKeyRes
    );
    expect(noKeyRes.statusCode).toBe(503);
    expect(noKeyRes.body.code).toBe('RAZORPAY_NOT_CONFIGURED');
  });

  it('computes server-authoritative intra-state CGST+SGST and inter-state IGST on COD orders', async () => {
    // Below Rs 999 in Maharashtra -> CGST+SGST, Rs 60 shipping
    const mhRes = createMockRes();
    await createOrderHandler(
      {
        method: 'POST',
        body: {
          items: [{ sku: products[0].variants[0].sku, quantity: 1 }],
          shippingAddress: validAddress,
          paymentMethod: 'COD',
        },
      },
      mhRes
    );
    expect(mhRes.statusCode).toBe(201);
    expect(mhRes.body.ok).toBe(true);
    expect(mhRes.body.paymentMethod).toBe('COD');
    expect(mhRes.body.totals.cgstPaise).toBeGreaterThan(0);
    expect(mhRes.body.totals.sgstPaise).toBeGreaterThan(0);
    expect(mhRes.body.totals.igstPaise).toBe(0);
    expect(mhRes.body.totals.shippingPaise).toBe(6000);

    // Above Rs 999 in Karnataka -> IGST, free shipping
    const kaRes = createMockRes();
    await createOrderHandler(
      {
        method: 'POST',
        body: {
          items: [{ sku: comboBundles[0].sku, quantity: 2 }],
          shippingAddress: {
            ...validAddress,
            city: 'Bengaluru',
            state: 'Karnataka',
            pincode: '560001',
          },
          paymentMethod: 'COD',
        },
      },
      kaRes
    );
    expect(kaRes.statusCode).toBe(201);
    expect(kaRes.body.totals.igstPaise).toBeGreaterThan(0);
    expect(kaRes.body.totals.cgstPaise).toBe(0);
    expect(kaRes.body.totals.sgstPaise).toBe(0);
    expect(kaRes.body.totals.shippingPaise).toBe(0);
  });

  it('validates /api/orders/verify HMAC signature and rejects bad signatures', async () => {
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_verify_secret';
    const orderId = 'order_ABC123';
    const paymentId = 'pay_XYZ789';
    const goodSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const failRes = createMockRes();
    await verifyOrderHandler(
      {
        method: 'POST',
        body: {
          orderNumber: 'PRD-20261210-AA11BB',
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: '0'.repeat(64),
        },
      },
      failRes
    );
    expect(failRes.statusCode).toBe(400);

    const okRes = createMockRes();
    await verifyOrderHandler(
      {
        method: 'POST',
        body: {
          orderNumber: 'PRD-20261210-AA11BB',
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          razorpay_signature: goodSig,
        },
      },
      okRes
    );
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.verified).toBe(true);
  });

  it('rejects unsigned webhooks and accepts valid raw-body Razorpay webhook events', async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_secret_999';
    const payload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_hook_1',
            order_id: 'order_hook_1',
          },
        },
      },
    });
    const sig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(payload)
      .digest('hex');

    const badWebhookRes = createMockRes();
    await webhookHandler(
      {
        method: 'POST',
        headers: { 'x-razorpay-signature': 'f'.repeat(64) },
        rawBody: Buffer.from(payload, 'utf8'),
      },
      badWebhookRes
    );
    expect(badWebhookRes.statusCode).toBe(400);

    const okWebhookRes = createMockRes();
    await webhookHandler(
      {
        method: 'POST',
        headers: {
          'x-razorpay-signature': sig,
          'x-razorpay-event-id': 'evt_12345',
        },
        rawBody: Buffer.from(payload, 'utf8'),
      },
      okWebhookRes
    );
    expect(okWebhookRes.statusCode).toBe(200);
    expect(okWebhookRes.body.status).toBe('ok');
  });
});

describe('Checkout, Policy Pages & CartDrawer Integration', () => {
  it('shows empty-cart screen when /checkout has 0 items', () => {
    render(
      <MemoryRouter>
        <CartProvider initialItems={[]}>
          <CheckoutPage />
        </CartProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Your cart is empty/i)).toBeInTheDocument();
  });

  it('validates checkout shipping form when cart is populated', () => {
    const populatedItem = {
      sku: products[0].variants[0].sku,
      slug: products[0].slug,
      name: products[0].name,
      variantLabel: products[0].variants[0].weightLabel,
      unitPricePaise: products[0].variants[0].pricePaise,
      image: products[0].image,
      quantity: 1,
      gstRatePercent: 5,
    };

    render(
      <MemoryRouter>
        <CartProvider initialItems={[populatedItem]}>
          <CheckoutPage />
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /Secure Checkout/i })).toBeInTheDocument();
    expect(screen.getByText(/CGST \(2\.5%\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Pay Securely/i }));
    expect(screen.getByText(/Enter a valid 6-digit Indian PIN code/i)).toBeInTheDocument();
  });

  it('renders Refund & Cancellation Policy page and Footer Razorpay KYC links', () => {
    render(
      <MemoryRouter initialEntries={['/policies/refund-cancellation']}>
        <Routes>
          <Route path="/policies/:policySlug" element={<PolicyPage />} />
        </Routes>
        <Footer />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: /Refund & Cancellation Policy/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/within 48 hours of delivery/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/policies/privacy'
    );
    expect(screen.getByRole('link', { name: /Refund & Cancellation/i })).toHaveAttribute(
      'href',
      '/policies/refund-cancellation'
    );
  });

  it('renders Proceed to Checkout link in CartDrawer when cart has items', () => {
    const sampleItem = {
      sku: products[0].variants[0].sku,
      slug: products[0].slug,
      name: products[0].name,
      variantLabel: products[0].variants[0].weightLabel,
      unitPricePaise: products[0].variants[0].pricePaise,
      image: products[0].image,
      quantity: 1,
      gstRatePercent: 5,
    };

    render(
      <MemoryRouter>
        <CartProvider initialItems={[sampleItem]}>
          <CartDrawer open={true} onClose={vi.fn()} />
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Proceed to Checkout/i })).toHaveAttribute(
      'href',
      '/checkout'
    );
  });
});

describe('EGM Break Tests & Regression Protections', () => {
  afterEach(() => {
    mockDb = null;
    vi.restoreAllMocks();
  });

  it('rejects XSS bracket payloads that sanitize down below minimum length before DB insert', () => {
    const res = shippingAddressSchema.safeParse({
      fullName: '<><><>',
      phone: '9920329133',
      line1: '<><>   ',
      city: '<>',
      state: 'Maharashtra',
      pincode: '421302',
    });
    expect(res.success).toBe(false);
  });

  it('rejects duplicate SKU line quantity inflation (>99 per SKU) and deactivated DB SKUs', async () => {
    const sku = products[0].variants[0].sku;

    // Duplicate SKU lines totaling 110 > 99 max
    const dupRes = createMockRes();
    await createOrderHandler(
      {
        method: 'POST',
        body: {
          items: [
            { sku, quantity: 55 },
            { sku, quantity: 55 },
          ],
          shippingAddress: {
            fullName: 'Adheep Sharma',
            phone: '9920329133',
            line1: 'House 100, Gurudev Shopping Plaza',
            line2: '',
            city: 'Bhiwandi',
            state: 'Maharashtra',
            pincode: '421302',
          },
          paymentMethod: 'COD',
        },
      },
      dupRes
    );
    expect(dupRes.statusCode).toBe(400);
    expect(dupRes.body.error).toMatch(/Maximum 99 packs/i);

    // Mock Postgres where products[0] exists but variant isActive === false -> fallback SKU deleted
    mockDb = {
      select: () => ({
        from: async (table) => {
          if (table && Object.prototype.hasOwnProperty.call(table, 'slug')) {
            return [{ id: 1, name: products[0].name, hsnCode: '0712', gstRatePercent: 5, isActive: true }];
          }
          return [
            {
              id: 1,
              productId: 1,
              sku,
              weightLabel: '100 g',
              pricePaise: 11900,
              isActive: false,
            },
          ];
        },
      }),
    };

    const inactiveRes = createMockRes();
    await createOrderHandler(
      {
        method: 'POST',
        body: {
          items: [{ sku, quantity: 1 }],
          shippingAddress: {
            fullName: 'Adheep Sharma',
            phone: '9920329133',
            line1: 'House 100, Gurudev Shopping Plaza',
            line2: '',
            city: 'Bhiwandi',
            state: 'Maharashtra',
            pincode: '421302',
          },
          paymentMethod: 'COD',
        },
      },
      inactiveRes
    );
    expect(inactiveRes.statusCode).toBe(400);
    expect(inactiveRes.body.error).toMatch(/Invalid or unavailable SKU/i);
  });

  it('keeps CGST and SGST balanced within 1 paisa at summary level and avoids stream hang on readableEnded', async () => {
    const totals = calculateOrderTotals(
      [
        { unitPricePaise: 11900, quantity: 1, gstRatePercent: 5 },
        { unitPricePaise: 12900, quantity: 1, gstRatePercent: 5 },
        { unitPricePaise: 14900, quantity: 1, gstRatePercent: 5 },
      ],
      { isInterState: false }
    );
    expect(Math.abs(totals.cgstPaise - totals.sgstPaise)).toBeLessThanOrEqual(1);

    // Already-ended request stream must resolve immediately without timing out
    const buf = await readRawBody({
      readableEnded: true,
      body: { event: 'payment.captured' },
    });
    expect(buf.toString('utf8')).toBe('{"event":"payment.captured"}');
  });

  it('validates /api/orders/:orderNumber format and handles OrderSuccessPage reload without lying about online payment', async () => {
    const badGet = createMockRes();
    await getOrderHandler({ method: 'GET', query: { orderNumber: 'invalid-ref' } }, badGet);
    expect(badGet.statusCode).toBe(400);
    expect(badGet.headers['Cache-Control']).toBe('private, no-store');

    const unauthGet = createMockRes();
    await getOrderHandler(
      { method: 'GET', query: { orderNumber: 'PRD-20261210-AA11BB22CC' } },
      unauthGet
    );
    expect(unauthGet.statusCode).toBe(401);
    expect(unauthGet.body.requiresVerification).toBe(true);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 404,
      json: async () => ({ error: 'Order not found' }),
    });

    render(
      <MemoryRouter initialEntries={['/orders/PRD-20261210-AA11BB']}>
        <Routes>
          <Route path="/orders/:orderNumber" element={<OrderSuccessPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Order record unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/Paid Online \(Razorpay\)/i)).not.toBeInTheDocument();
  });

  it('enforces token or PIN/phone verification on /api/orders/:orderNumber and unlocks via OrderSuccessPage form', async () => {
    const orderRef = 'PRD-20261217-AABBCCDDEE';
    const validToken = createOrderReceiptToken(orderRef);

    mockDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [
              {
                orderNumber: orderRef,
                paymentMethod: 'PREPAID',
                paymentStatus: 'PAID',
                fulfillmentStatus: 'SHIPPED',
                subtotalPaise: 14900,
                shippingPaise: 6000,
                totalPaise: 20900,
                shippingState: 'Maharashtra',
                shippingPincode: '421302',
                shippingPhone: '+919920329133',
                courierName: 'Delhivery',
                trackingNumber: 'DLV123456',
                createdAt: new Date('2026-12-17T06:00:00Z'),
              },
            ],
          }),
        }),
      }),
    };

    try {
      // Wrong PIN returns uniform 404 (no existence oracle)
      const badVerifyRes = createMockRes();
      await getOrderHandler(
        { method: 'GET', query: { orderNumber: orderRef, verify: '110001' } },
        badVerifyRes
      );
      expect(badVerifyRes.statusCode).toBe(404);
      expect(badVerifyRes.body.requiresVerification).toBe(true);

      // Valid last 4 digits of phone returns 200 without PII
      const phoneVerifyRes = createMockRes();
      await getOrderHandler(
        { method: 'GET', query: { orderNumber: orderRef, verify: '9133' } },
        phoneVerifyRes
      );
      expect(phoneVerifyRes.statusCode).toBe(200);
      expect(phoneVerifyRes.body.order.trackingNumber).toBe('DLV123456');
      expect(phoneVerifyRes.body.order.shippingPhone).toBeUndefined();
      expect(phoneVerifyRes.body.order.shippingPincode).toBeUndefined();

      // Valid HMAC token returns 200
      const tokenRes = createMockRes();
      await getOrderHandler(
        { method: 'GET', query: { orderNumber: orderRef, token: validToken } },
        tokenRes
      );
      expect(tokenRes.statusCode).toBe(200);
      expect(tokenRes.body.order.paymentStatus).toBe('PAID');
    } finally {
      mockDb = null;
    }

    // OrderSuccessPage prompts for PIN/mobile verification on 401 and unlocks on valid submission
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ requiresVerification: true }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          order: {
            orderNumber: orderRef,
            paymentMethod: 'PREPAID',
            paymentStatus: 'PAID',
            fulfillmentStatus: 'SHIPPED',
            shippingState: 'Maharashtra',
            courierName: 'Delhivery',
            trackingNumber: 'DLV123456',
            totals: { totalPaise: 20900 },
          },
        }),
      });

    render(
      <MemoryRouter initialEntries={[`/orders/${orderRef}`]}>
        <Routes>
          <Route path="/orders/:orderNumber" element={<OrderSuccessPage />} />
        </Routes>
      </MemoryRouter>
    );

    const verifyInput = await screen.findByLabelText(/Delivery PIN \(6 digits\) or Mobile Last 4/i);
    fireEvent.change(verifyInput, { target: { value: '9133' } });
    fireEvent.click(screen.getByRole('button', { name: /View Order Status/i }));

    expect(await screen.findByText(/Delhivery • DLV123456/i)).toBeInTheDocument();
    expect(screen.getByText(/Paid Online \(Razorpay\)/i)).toBeInTheDocument();
  });

  it('lists North-East states and Union Territories in Checkout and shows clean unknown collection fallback', () => {
    const item = {
      sku: products[0].variants[0].sku,
      slug: products[0].slug,
      name: products[0].name,
      variantLabel: products[0].variants[0].weightLabel,
      unitPricePaise: products[0].variants[0].pricePaise,
      image: products[0].image,
      quantity: 1,
      gstRatePercent: 5,
    };

    const { unmount } = render(
      <MemoryRouter>
        <CartProvider initialItems={[item]}>
          <CheckoutPage />
        </CartProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('option', { name: 'Ladakh' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Manipur' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Puducherry' })).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/collections/unknown-category']}>
        <CartProvider initialItems={[]}>
          <Routes>
            <Route path="/collections/:category" element={<ShopPage />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: /Collection Not Found/i })).toBeInTheDocument();
  });
});
