import { describe, expect, it } from 'vitest';
import healthHandler from '../../api/health';
import productsHandler from '../../api/products';
import b2bHandler from '../../api/b2b-enquiries';
import {
  b2bEnquiriesTable,
  inventoryBatchesTable,
  ordersTable,
  productsTable,
  productVariantsTable,
  webhookEventsTable,
} from '../../src/db/schema';

function createMockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, val) {
      this.headers[key] = val;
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

describe('Phase 1 Drizzle Schema & API Route Handlers', () => {
  it('defines core e-commerce relational tables', () => {
    expect(productsTable).toBeDefined();
    expect(productVariantsTable).toBeDefined();
    expect(inventoryBatchesTable).toBeDefined();
    expect(ordersTable).toBeDefined();
    expect(webhookEventsTable).toBeDefined();
    expect(b2bEnquiriesTable).toBeDefined();
  });

  it('returns health status and rejects non-GET requests on /api/health', () => {
    const resGet = createMockRes();
    healthHandler({ method: 'GET' }, resGet);
    expect(resGet.statusCode).toBe(200);
    expect(resGet.body.ok).toBe(true);

    const resPost = createMockRes();
    healthHandler({ method: 'POST' }, resPost);
    expect(resPost.statusCode).toBe(405);
  });

  it('serves fallback catalog cleanly on GET /api/products when DB is not wired', async () => {
    const prevUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const res = createMockRes();
      await productsHandler({ method: 'GET' }, res);
      expect(res.statusCode).toBe(200);
      expect(res.body.source).toBe('catalog-fallback');
      expect(res.body.count).toBe(15);
    } finally {
      if (prevUrl !== undefined) process.env.DATABASE_URL = prevUrl;
    }
  });

  it('validates, sanitizes, and enforces POST method on /api/b2b-enquiries', async () => {
    const prevUrl = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    try {
      const resMethod = createMockRes();
      await b2bHandler({ method: 'GET' }, resMethod);
      expect(resMethod.statusCode).toBe(405);

      const resBad = createMockRes();
      await b2bHandler(
        { method: 'POST', body: { businessName: 'A', phone: '123', email: 'bad' } },
        resBad
      );
      expect(resBad.statusCode).toBe(400);

      const resOk = createMockRes();
      await b2bHandler(
        {
          method: 'POST',
          body: {
            businessName: 'Paradiese Kitchen <script>',
            contactName: 'Adheep',
            phone: '9920329133',
            email: 'buyer@example.com',
            productInterest: 'Tomato Powder 1 kg',
            estimatedMonthlyKg: 40,
            marketingConsent: true,
          },
        },
        resOk
      );
      expect(resOk.statusCode).toBe(201);
      expect(resOk.body.ok).toBe(true);
      expect(resOk.body.enquiry.businessName).toBe('Paradiese Kitchen script');
    } finally {
      if (prevUrl !== undefined) process.env.DATABASE_URL = prevUrl;
    }
  });
});
