import crypto from 'node:crypto';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { comboBundles, products } from '../../src/data/products';
import { CartProvider } from '../../src/context/CartContext';
import {
  generateOrderNumber,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../src/lib/commerce/razorpay';
import createOrderHandler from '../../api/orders/create';
import verifyOrderHandler from '../../api/orders/verify';
import webhookHandler from '../../api/webhooks/razorpay';
import CheckoutPage from '../../src/pages/CheckoutPage';
import PolicyPage from '../../src/pages/PolicyPage';
import Footer from '../../src/components/Footer';
import CartDrawer from '../../src/components/CartDrawer';

vi.mock('lenis/react', () => ({
  useLenis: () => null,
}));

vi.mock('../../src/db/client.js', () => ({
  getDb: () => null,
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

  it('generates readable PRD-YYYYMMDD-XXXXXX order numbers', () => {
    const orderNo = generateOrderNumber();
    expect(orderNo).toMatch(/^PRD-\d{8}-[A-F0-9]{6}$/);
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
