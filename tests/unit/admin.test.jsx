import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetDb = vi.fn(() => null);

vi.mock('../../src/db/client.js', () => ({
  getDb: () => mockGetDb(),
}));

import {
  ADMIN_COOKIE_NAME,
  checkLoginRateLimit,
  clearFailedLogins,
  createAdminSessionToken,
  isAdminConfigured,
  recordFailedLogin,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from '../../src/lib/commerce/adminAuth.js';
import sessionHandler from '../../api/admin/session.js';
import adminOrdersHandler from '../../api/admin/orders.js';
import adminCatalogHandler from '../../api/admin/catalog.js';
import adminSettingsHandler from '../../api/admin/settings.js';
import productsHandler from '../../api/products.js';
import {
  buildOrdersCsv,
  paiseToRupeesInput,
  rupeesInputToPaise,
  sanitizeCsvCell,
} from '../../src/components/admin/adminFormatters.js';
import { CartProvider } from '../../src/context/CartContext';
import ProductCard from '../../src/components/ProductCard';
import AdminPage from '../../src/pages/AdminPage';
import { products as fallbackProducts } from '../../src/data/products.js';

function createRes() {
  const headers = {};
  let statusCode = 200;
  let body = null;
  return {
    setHeader(name, val) {
      headers[name.toLowerCase()] = val;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
    getHeaders: () => headers,
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

describe('Admin Security, API Endpoints & Dashboard UI', () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    mockGetDb.mockReset();
    mockGetDb.mockReturnValue(null);
    delete process.env.ADMIN_PASSWORD;
    delete process.env.AUTH_SECRET;
    clearFailedLogins('198.51.100.7');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    process.env = { ...ORIGINAL_ENV };
  });

  it('fails closed when ADMIN_PASSWORD is unset or too short and rejects tampered/expired tokens', () => {
    expect(isAdminConfigured()).toBe(false);
    expect(verifyAdminPassword('anything')).toBe(false);
    expect(createAdminSessionToken()).toBeNull();

    process.env.ADMIN_PASSWORD = 'short';
    expect(isAdminConfigured()).toBe(false);

    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    expect(isAdminConfigured()).toBe(true);
    expect(verifyAdminPassword('ParadieseStrongAdmin!2026')).toBe(true);
    expect(verifyAdminPassword('ParadieseStrongAdmin!2025')).toBe(false);

    const created = createAdminSessionToken();
    expect(created?.token).toBeTruthy();
    expect(verifyAdminSessionToken(created.token)?.sub).toBe('admin');

    const [payloadB64, sigB64] = created.token.split('.');
    const tamperedSig = `${sigB64.slice(0, -1)}X`;
    expect(verifyAdminSessionToken(`${payloadB64}.${tamperedSig}`)).toBeNull();

    // Token expired check (>12 hours later)
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 13 * 60 * 60 * 1000);
    expect(verifyAdminSessionToken(created.token)).toBeNull();
    nowSpy.mockRestore();
  });

  it('enforces per-IP brute-force lockout after 5 failed admin login attempts', () => {
    const ip = '198.51.100.7';
    expect(checkLoginRateLimit(ip).allowed).toBe(true);
    for (let i = 0; i < 5; i++) {
      recordFailedLogin(ip);
    }
    const locked = checkLoginRateLimit(ip);
    expect(locked.allowed).toBe(false);
    expect(locked.retryAfterSec).toBeGreaterThan(0);

    clearFailedLogins(ip);
    expect(checkLoginRateLimit(ip).allowed).toBe(true);
  });

  it('handles session login, HttpOnly cookie issuance, verification, and logout', async () => {
    const resUnset = createRes();
    await sessionHandler({ method: 'GET', headers: {} }, resUnset);
    expect(resUnset.getStatus()).toBe(200);
    expect(resUnset.getBody()).toMatchObject({ configured: false, authenticated: false });

    const resPostUnset = createRes();
    await sessionHandler({ method: 'POST', headers: {}, body: { password: 'test' } }, resPostUnset);
    expect(resPostUnset.getStatus()).toBe(503);
    expect(resPostUnset.getBody().code).toBe('ADMIN_NOT_CONFIGURED');

    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';

    const resWrong = createRes();
    await sessionHandler(
      { method: 'POST', headers: {}, body: { password: 'wrong-password' } },
      resWrong
    );
    expect(resWrong.getStatus()).toBe(401);

    const resOk = createRes();
    await sessionHandler(
      { method: 'POST', headers: {}, body: { password: 'ParadieseStrongAdmin!2026' } },
      resOk
    );
    expect(resOk.getStatus()).toBe(200);
    expect(resOk.getBody().authenticated).toBe(true);
    const cookieHeader = resOk.getHeaders()['set-cookie'];
    expect(cookieHeader).toContain(`${ADMIN_COOKIE_NAME}=`);
    expect(cookieHeader).toContain('HttpOnly');
    expect(cookieHeader).toContain('SameSite=Strict');

    const cookiePair = cookieHeader.split(';')[0];
    const resCheck = createRes();
    await sessionHandler({ method: 'GET', headers: { cookie: cookiePair } }, resCheck);
    expect(resCheck.getBody()).toMatchObject({ configured: true, authenticated: true });

    const resLogout = createRes();
    await sessionHandler({ method: 'DELETE', headers: {} }, resLogout);
    expect(resLogout.getStatus()).toBe(200);
    expect(resLogout.getHeaders()['set-cookie']).toContain('Max-Age=0');
  });

  it('rejects unauthenticated requests to protected admin API routes with 401', async () => {
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';

    for (const handler of [adminOrdersHandler, adminCatalogHandler, adminSettingsHandler]) {
      const res = createRes();
      await handler({ method: 'GET', headers: {} }, res);
      expect(res.getStatus()).toBe(401);
    }
  });

  it('validates and persists store settings via /api/admin/settings when authenticated', async () => {
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    const { token } = createAdminSessionToken();
    const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const savedRow = {
      id: 'default',
      announcementEnabled: true,
      announcementText: 'Monsoon Dispatch Offer — Free Delivery ₹799+',
      freeShippingThresholdPaise: 79900,
      standardShippingPaise: 5000,
      supportWhatsapp: '919920329133',
      supportEmail: 'Paradiesesundrycrunchi@gmail.com',
      showGstin: true,
      gstin: '27ABCDE1234F1Z5',
      heroBannerNote: 'Fresh Dehydrated Pantry',
      maintenanceMode: false,
    };

    mockGetDb.mockReturnValue({
      insert: () => ({
        values: () => ({
          onConflictDoUpdate: () => ({
            returning: async () => [savedRow],
          }),
        }),
      }),
    });

    const badRes = createRes();
    await adminSettingsHandler(
      {
        method: 'PUT',
        headers: { cookie },
        body: { ...savedRow, supportWhatsapp: 'invalid-phone' },
      },
      badRes
    );
    expect(badRes.getStatus()).toBe(400);

    const goodRes = createRes();
    await adminSettingsHandler(
      {
        method: 'PUT',
        headers: { cookie },
        body: savedRow,
      },
      goodRes
    );
    expect(goodRes.getStatus()).toBe(200);
    expect(goodRes.getBody().settings.freeShippingThresholdPaise).toBe(79900);
  });

  it('validates and updates catalog prices & stock transactionally via /api/admin/catalog', async () => {
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    const { token } = createAdminSessionToken();
    const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const updatedSetCalls = [];
    const fakeTx = {
      update: () => ({
        set: (payload) => {
          updatedSetCalls.push(payload);
          return {
            where: () => ({
              returning: async () => [{ id: 10 }],
            }),
          };
        },
      }),
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: 5 }],
          }),
        }),
      }),
    };

    const dbProducts = [{ id: 'tomato-powder', name: 'Tomato Powder', isActive: true, b2bEnabled: true }];
    const dbVariants = [
      {
        id: 10,
        productId: 'tomato-powder',
        sku: 'PRD-TOM-100',
        weightLabel: '100 g',
        weightGrams: 100,
        pricePaise: 12900,
        mrpPaise: 15500,
        isActive: true,
      },
    ];
    const dbBatches = [{ id: 5, variantId: 10, batchCode: 'B1', qtyAvailable: 42, qtyReserved: 0 }];

    let selectCount = 0;
    mockGetDb.mockReturnValue({
      transaction: async (cb) => cb(fakeTx),
      select: () => ({
        from: () => {
          selectCount += 1;
          if (selectCount === 1) return { orderBy: async () => dbProducts };
          if (selectCount === 2) return { orderBy: async () => dbVariants };
          return Promise.resolve(dbBatches);
        },
      }),
    });

    const res = createRes();
    await adminCatalogHandler(
      {
        method: 'PATCH',
        headers: { cookie },
        body: {
          productId: 'tomato-powder',
          isActive: true,
          variants: [
            {
              sku: 'PRD-TOM-100',
              pricePaise: 12900,
              mrpPaise: 15500,
              isActive: true,
              qtyAvailable: 42,
            },
          ],
        },
      },
      res
    );

    expect(res.getStatus()).toBe(200);
    expect(res.getBody().products[0].variants[0].qtyAvailable).toBe(42);
    expect(updatedSetCalls.some((c) => c.pricePaise === 12900)).toBe(true);
    expect(updatedSetCalls.some((c) => c.qtyAvailable === 42)).toBe(true);
  });

  it('hydrates live prices & settings in /api/products while preserving catalog fallback', async () => {
    const fallbackRes = createRes();
    await productsHandler({ method: 'GET', headers: {} }, fallbackRes);
    expect(fallbackRes.getStatus()).toBe(200);
    expect(fallbackRes.getBody().source).toBe('catalog-fallback');
    expect(fallbackRes.getBody().count).toBe(15);

    const tomatoBase = fallbackProducts[0];
    let qIdx = 0;
    mockGetDb.mockReturnValue({
      select: () => ({
        from: () => ({
          where: () => {
            qIdx += 1;
            if (qIdx === 1) {
              return Promise.resolve([
                {
                  id: tomatoBase.id,
                  slug: tomatoBase.slug,
                  name: tomatoBase.name,
                  tagline: 'Freshly Edited Tagline',
                  description: tomatoBase.description,
                  category: tomatoBase.category,
                  filterCategory: tomatoBase.filterCategory,
                  hsnCode: tomatoBase.hsnCode,
                  gstRatePercent: tomatoBase.gstRatePercent,
                  image: tomatoBase.image,
                  isActive: true,
                  b2bEnabled: true,
                },
              ]);
            }
            if (qIdx === 2) {
              return {
                orderBy: async () => [
                  {
                    id: 1,
                    productId: tomatoBase.id,
                    sku: tomatoBase.variants[0].sku,
                    weightLabel: '100 g',
                    weightGrams: 100,
                    pricePaise: 14900,
                    mrpPaise: 17500,
                    b2bMinQty: 5,
                    isActive: true,
                  },
                ],
              };
            }
            return {
              limit: async () => [
                {
                  id: 'default',
                  announcementEnabled: false,
                  freeShippingThresholdPaise: 79900,
                },
              ],
            };
          },
        }),
      }),
    });

    const liveRes = createRes();
    await productsHandler({ method: 'GET', headers: {} }, liveRes);
    expect(liveRes.getStatus()).toBe(200);
    expect(liveRes.getBody().source).toBe('postgres');
    expect(liveRes.getBody().products[0].tagline).toBe('Freshly Edited Tagline');
    expect(liveRes.getBody().products[0].variants[0].pricePaise).toBe(14900);
    expect(liveRes.getBody().settings.freeShippingThresholdPaise).toBe(79900);
  });

  it('escapes formula injection in CSV export and converts Rupees <-> Paise safely', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+919920329133')).toBe('"\'+919920329133"');
    expect(paiseToRupeesInput(11900)).toBe('119');
    expect(rupeesInputToPaise('149.50')).toBe(14950);

    const csv = buildOrdersCsv([
      {
        orderNumber: 'ORD-2026-001',
        createdAt: '2026-12-10T10:00:00.000Z',
        paymentMethod: 'PREPAID',
        paymentStatus: 'PAID',
        fulfillmentStatus: 'PACKED',
        totalPaise: 99900,
        shippingAddressJson: { fullName: 'Asha', phone: '9920329133', city: 'Thane', state: 'Maharashtra', pincode: '421302' },
        items: [{ productName: 'Tomato Powder', variantLabel: '500 g', quantity: 2 }],
      },
    ]);
    expect(csv).toContain('ORD-2026-001');
    expect(csv).toContain('999.00');
  });

  it('renders AdminPage setup warning when unconfigured and full Admin workspace after sign-in', async () => {
    const fetchMock = vi.fn(async (url, opts) => {
      if (url === '/api/admin/session' && (!opts?.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, configured: false, authenticated: false }),
        };
      }
      return { ok: false, status: 500, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    expect(await screen.findByText(/ADMIN_NOT_CONFIGURED/i)).toBeInTheDocument();
    cleanup();

    const ordersPayload = {
      ok: true,
      metrics: {
        totalRevenuePaise: 145000,
        totalOrders: 1,
        unfulfilledCount: 1,
        newB2bCount: 1,
        activeProductsCount: 15,
        lowStockVariants: 1,
        razorpayConfigured: true,
      },
      orders: [
        {
          orderNumber: 'ORD-ADMIN-901',
          createdAt: '2026-12-13T10:00:00.000Z',
          paymentMethod: 'COD',
          paymentStatus: 'COD_CONFIRMED',
          fulfillmentStatus: 'UNFULFILLED',
          subtotalPaise: 95238,
          cgstPaise: 2381,
          sgstPaise: 2381,
          igstPaise: 0,
          shippingPaise: 0,
          totalPaise: 100000,
          shippingAddressJson: {
            fullName: 'Rohan Joshi',
            phone: '9820012345',
            line1: '14 Station Road',
            city: 'Bhiwandi',
            state: 'Maharashtra',
            pincode: '421302',
          },
          items: [
            {
              id: 1,
              sku: 'PRD-TOM-500',
              productName: 'Tomato Powder',
              variantLabel: '500 g',
              hsnCode: '071290',
              quantity: 2,
              lineTotalPaise: 100000,
            },
          ],
        },
      ],
      b2bEnquiries: [
        {
          id: 12,
          businessName: 'SpiceCraft Foods',
          contactName: 'Kiran Patel',
          phone: '9820098200',
          email: 'kiran@spicecraft.in',
          productInterest: 'Tomato & Onion Bulk',
          estimatedMonthlyKg: 50,
          status: 'NEW',
          createdAt: '2026-12-13T08:00:00.000Z',
        },
      ],
      webhooks: [],
    };

    const catalogPayload = {
      ok: true,
      products: [
        {
          id: 'tomato-powder',
          name: 'Tomato Powder',
          category: 'Vegetable Powder',
          tagline: 'Tangy, rich tomato essence',
          hsnCode: '071290',
          gstRatePercent: 5,
          image: '/images/products/tomato-showcase.webp',
          isActive: true,
          b2bEnabled: true,
          variants: [
            {
              sku: 'PRD-TOM-100',
              weightLabel: '100 g',
              pricePaise: 11900,
              mrpPaise: 14500,
              isActive: true,
              qtyAvailable: 12,
            },
          ],
        },
      ],
    };

    const authFetchMock = vi.fn(async (url, opts) => {
      if (url === '/api/admin/session' && (!opts?.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, configured: true, authenticated: false }),
        };
      }
      if (url === '/api/admin/session' && opts?.method === 'POST') {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, authenticated: true }),
        };
      }
      if (url === '/api/admin/orders') {
        return { ok: true, status: 200, json: async () => ordersPayload };
      }
      if (url === '/api/admin/catalog') {
        return { ok: true, status: 200, json: async () => catalogPayload };
      }
      if (url === '/api/admin/settings') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            settings: {
              announcementEnabled: true,
              announcementText: 'Free shipping across India on orders above ₹999',
              freeShippingThresholdPaise: 99900,
              standardShippingPaise: 6000,
              supportWhatsapp: '919920329133',
              supportEmail: 'Paradiesesundrycrunchi@gmail.com',
              showGstin: false,
              gstin: '',
              heroBannerNote: 'Small-Batch Dehydrated Kitchen Pantry',
              maintenanceMode: false,
            },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', authFetchMock);

    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>
    );

    const pwInput = await screen.findByLabelText(/Admin Password/i);
    fireEvent.change(pwInput, { target: { value: 'StrongPassword123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign In to Admin Panel/i }));

    expect(await screen.findByText(/Confirmed Revenue/i)).toBeInTheDocument();
    expect(await screen.findByText('ORD-ADMIN-901')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Orders & Dispatch/i }));
    expect(await screen.findByPlaceholderText(/Search order #/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Products & Stock/i }));
    expect(await screen.findByText('Tomato Powder')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /B2B Leads/i }));
    expect(await screen.findByText('SpiceCraft Foods')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Site Settings/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/Free Shipping Minimum/i)).toHaveValue(999);
    });
  });

  it('disables Quick Add cleanly on ProductCard when variant inStock is false', () => {
    const outOfStockProd = {
      ...fallbackProducts[0],
      variants: fallbackProducts[0].variants.map((v) => ({ ...v, inStock: false })),
    };

    render(
      <MemoryRouter>
        <CartProvider initialItems={[]}>
          <ProductCard product={outOfStockProd} />
        </CartProvider>
      </MemoryRouter>
    );

    const btn = screen.getByRole('button', { name: /Out of Stock/i });
    expect(btn).toBeDisabled();
  });
});
