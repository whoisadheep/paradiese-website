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
  getBatchExpiryStatus,
  makeFreshBatchCode,
  paiseToRupeesInput,
  rupeesInputToPaise,
  sanitizeCsvCell,
} from '../../src/components/admin/adminFormatters.js';
import {
  isStorageConfigured,
  stripBase64Prefix,
  uploadProductImage,
} from '../../src/lib/commerce/storage.js';
import {
  extractProductDraftFromImage,
  isAiAutofillConfigured,
  normalizeAiDraft,
} from '../../src/lib/commerce/aiAutofill.js';
import { buildProductJsonLd } from '../../src/lib/commerce/seo.js';
import {
  claimAndNotifyPrepaidOrder,
  formatOrderAlertPayloads,
  getNotificationCapabilities,
  sendOrderConfirmedAlerts,
} from '../../src/lib/commerce/notifications.js';
import { brandInfo, products as fallbackProducts } from '../../src/data/products.js';
import { CartProvider } from '../../src/context/CartContext';
import AdminCatalogPanel from '../../src/components/admin/AdminCatalogPanel';
import AdminOrdersPanel from '../../src/components/admin/AdminOrdersPanel';
import AdminB2BPanel from '../../src/components/admin/AdminB2BPanel';
import AdminSettingsPanel from '../../src/components/admin/AdminSettingsPanel';
import ProductCard from '../../src/components/ProductCard';
import AdminPage from '../../src/pages/AdminPage';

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
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.NEON_AI_GATEWAY_TOKEN;
    delete process.env.TELEGRAM_BOT_TOKEN;
    delete process.env.TELEGRAM_CHAT_ID;
    delete process.env.RESEND_API_KEY;
    delete process.env.ALERT_EMAIL_TO;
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

  it('fails closed for Neon Storage & AI Autofill when keys unset and sanitizes AI JSON drafts', async () => {
    expect(isStorageConfigured()).toBe(false);
    expect(isAiAutofillConfigured()).toBe(false);

    await expect(
      uploadProductImage({ base64Data: 'AAAA', mimeType: 'image/webp' })
    ).rejects.toMatchObject({ code: 'STORAGE_NOT_CONFIGURED' });

    await expect(
      extractProductDraftFromImage({ base64Data: 'AAAA', mimeType: 'image/webp' })
    ).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });

    expect(stripBase64Prefix('data:image/webp;base64,UklGRh4=')).toBe('UklGRh4=');

    const clean = normalizeAiDraft({
      name: '<script>alert(1)</script>Turmeric Powder',
      filterCategory: 'spice',
      hsnCode: '091030',
      tagline: '<b>Golden warmth</b> for curries',
      variants: [{ weightLabel: '100 g', weightGrams: 100, priceRupees: 150, mrpRupees: 100 }],
    });
    expect(clean.name).not.toContain('<');
    expect(clean.name).not.toContain('>');
    expect(clean.name).toContain('Turmeric Powder');
    expect(clean.slug).toBe('scriptalert-1-scriptturmeric-powder');
    expect(clean.variants[0].mrpPaise).toBeGreaterThanOrEqual(clean.variants[0].pricePaise);

    // Mock Gemini REST endpoint cleanly
    process.env.GEMINI_API_KEY = 'fake-gemini-key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: 'Spinach Powder',
                      filterCategory: 'vegetable',
                      category: 'Vegetable Powder',
                      hsnCode: '071290',
                      tagline: 'Rich iron-packed green leaf powder',
                      description: 'Gently dried fresh spinach leaves milled fine.',
                      ingredients: '100% Pure Dehydrated Spinach',
                      applications: ['Smoothies', 'Parathas'],
                      skuPrefix: 'SPN',
                      variants: [{ weightLabel: '100 g', weightGrams: 100, priceRupees: 149, mrpRupees: 179 }],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }))
    );

    const extracted = await extractProductDraftFromImage({
      base64Data: 'data:image/webp;base64,UklGRh4=',
      mimeType: 'image/webp',
    });
    expect(extracted.provider).toContain('gemini:');
    expect(extracted.draft.name).toBe('Spinach Powder');
    expect(extracted.draft.skuPrefix).toBe('PRD-SPN');
    expect(extracted.draft.variants[0].pricePaise).toBe(14900);
  });

  it('creates new custom products transactionally via POST /api/admin/catalog and rejects duplicates', async () => {
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    const { token } = createAdminSessionToken();
    const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const insertedTables = [];
    const fakeTx = {
      insert: () => ({
        values: (row) => {
          insertedTables.push(row);
          return {
            returning: async () => [{ id: 88 }],
          };
        },
      }),
    };

    const existingList = [{ id: 'tomato-powder', slug: 'tomato-powder', skuPrefix: 'PRD-TOM' }];
    let createdInCatalog = false;
    let selectPhase = 0;

    mockGetDb.mockReturnValue({
      select: () => ({
        from: () => {
          selectPhase += 1;
          if (!createdInCatalog && selectPhase === 1) {
            return Promise.resolve(existingList);
          }
          if (selectPhase % 3 === 2) {
            return {
              orderBy: async () => [
                {
                  id: 'spinach-powder',
                  slug: 'spinach-powder',
                  name: 'Spinach Powder',
                  category: 'Vegetable Powder',
                  isActive: true,
                  b2bEnabled: true,
                },
              ],
            };
          }
          if (selectPhase % 3 === 0) {
            return {
              orderBy: async () => [
                {
                  id: 88,
                  productId: 'spinach-powder',
                  sku: 'PRD-SPN-100',
                  weightLabel: '100 g',
                  weightGrams: 100,
                  pricePaise: 14900,
                  mrpPaise: 17900,
                  isActive: true,
                },
              ],
            };
          }
          return Promise.resolve([{ id: 1, variantId: 88, qtyAvailable: 75, qtyReserved: 0 }]);
        },
      }),
      transaction: async (cb) => {
        createdInCatalog = true;
        return cb(fakeTx);
      },
    });

    const dupRes = createRes();
    await adminCatalogHandler(
      {
        method: 'POST',
        headers: { cookie },
        body: {
          action: 'create_product',
          product: {
            name: 'Tomato Powder',
            slug: 'tomato-powder',
            filterCategory: 'vegetable',
            category: 'Vegetable Powder',
            hsnCode: '071290',
            tagline: 'Duplicate product slug',
            description: 'Duplicate slug should be rejected cleanly.',
            image: 'https://br-dark-wind-biyhz5cr.storage.c-5.ap-southeast-1.aws.neon.tech/product-images/t.webp',
            variants: [
              { weightLabel: '100 g', weightGrams: 100, pricePaise: 12900, mrpPaise: 14900, qtyAvailable: 50 },
            ],
          },
        },
      },
      dupRes
    );
    expect(dupRes.getStatus()).toBe(409);

    selectPhase = 0;
    const okRes = createRes();
    await adminCatalogHandler(
      {
        method: 'POST',
        headers: { cookie },
        body: {
          action: 'create_product',
          product: {
            name: 'Spinach Powder',
            slug: 'spinach-powder',
            skuPrefix: 'PRD-SPN',
            filterCategory: 'vegetable',
            category: 'Vegetable Powder',
            hsnCode: '071290',
            tagline: 'Vibrant iron-rich spinach leaf powder',
            description: 'Dehydrated leafy greens ready for smoothies, dals, and rotis.',
            image: 'https://br-dark-wind-biyhz5cr.storage.c-5.ap-southeast-1.aws.neon.tech/product-images/spn.webp',
            variants: [
              { weightLabel: '100 g', weightGrams: 100, pricePaise: 14900, mrpPaise: 17900, qtyAvailable: 75 },
            ],
          },
        },
      },
      okRes
    );
    expect(okRes.getStatus()).toBe(201);
    expect(insertedTables.some((r) => r.sku === 'PRD-SPN-100')).toBe(true);
    expect(insertedTables.some((r) => r.qtyAvailable === 75)).toBe(true);
  });

  it('keeps HTTPS Neon Storage image URLs intact in JSON-LD SEO schema', () => {
    const url = 'https://br-dark-wind-biyhz5cr.storage.c-5.ap-southeast-1.aws.neon.tech/product-images/spinach.webp';
    const ld = buildProductJsonLd(
      {
        ...fallbackProducts[0],
        image: url,
        posterImage: url,
      },
      brandInfo
    );
    expect(ld.image).toBe(url);
  });

  it('supports uploading photo, AI autofilling fields, and publishing via AdminAddProductModal', async () => {
    const onUploadImage = vi.fn(async () => ({
      ok: true,
      url: 'https://br-dark-wind-biyhz5cr.storage.c-5.ap-southeast-1.aws.neon.tech/product-images/turmeric.webp',
    }));
    const onAiAutofill = vi.fn(async () => ({
      ok: true,
      draft: {
        name: 'Salem Turmeric Powder',
        slug: 'salem-turmeric-powder',
        skuPrefix: 'PRD-TRM',
        filterCategory: 'spice',
        category: 'Spice Powder',
        hsnCode: '091030',
        gstRatePercent: 5,
        shelfLifeMonths: 12,
        tagline: 'High-curcumin single-origin golden haldi',
        badge: 'New Launch',
        sensoryNote: 'Earthy, warm golden colour',
        description: 'Pure dehydrated Salem turmeric roots finely milled for daily tadka and immunity.',
        ingredients: '100% Pure Salem Turmeric Root',
        storage: 'Store cool & dry',
        applications: ['Curries', 'Golden Milk'],
        variants: [{ weightLabel: '100 g', weightGrams: 100, pricePaise: 13900, mrpPaise: 16900, qtyAvailable: 60, isActive: true }],
      },
    }));
    const onCreateProduct = vi.fn(async () => ({ ok: true }));

    render(
      <AdminCatalogPanel
        products={[]}
        onSaveProduct={vi.fn()}
        onSyncCatalog={vi.fn()}
        onUploadImage={onUploadImage}
        onAiAutofill={onAiAutofill}
        onCreateProduct={onCreateProduct}
        capabilities={{ storageConfigured: true, aiConfigured: true }}
        syncing={false}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Add New Product/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Upload product photo/i);
    const fakeFile = new File(['hello-webp'], 'turmeric.webp', { type: 'image/webp' });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });

    await waitFor(() => {
      expect(onUploadImage).toHaveBeenCalledTimes(1);
      expect(onAiAutofill).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText(/Product Name/i)).toHaveValue('Salem Turmeric Powder');
    });

    fireEvent.click(screen.getByRole('button', { name: /Publish Product Live/i }));
    await waitFor(() => {
      expect(onCreateProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Salem Turmeric Powder',
          slug: 'salem-turmeric-powder',
          skuPrefix: 'PRD-TRM',
          hsnCode: '091030',
        })
      );
    });
  });

  it('allows swapping product photo via PATCH /api/admin/catalog and inline Change Photo button', async () => {
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    const { token } = createAdminSessionToken();
    const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const updatedRows = [];
    const fakeTx = {
      update: () => ({
        set: (payload) => {
          updatedRows.push(payload);
          return { where: () => ({ returning: async () => [] }) };
        },
      }),
    };

    const newImg =
      'https://br-dark-wind-biyhz5cr.storage.c-5.ap-southeast-1.aws.neon.tech/product-images/tomato-real.webp';

    let sIdx = 0;
    mockGetDb.mockReturnValue({
      transaction: async (cb) => cb(fakeTx),
      select: () => ({
        from: () => {
          sIdx += 1;
          if (sIdx === 1) {
            return {
              orderBy: async () => [
                {
                  id: 'tomato-powder',
                  name: 'Tomato Powder',
                  image: newImg,
                  posterImage: newImg,
                  isActive: true,
                },
              ],
            };
          }
          if (sIdx === 2) return { orderBy: async () => [] };
          return Promise.resolve([]);
        },
      }),
    });

    const badImgRes = createRes();
    await adminCatalogHandler(
      {
        method: 'PATCH',
        headers: { cookie },
        body: { productId: 'tomato-powder', image: 'javascript:alert(1)' },
      },
      badImgRes
    );
    expect(badImgRes.getStatus()).toBe(400);

    const okImgRes = createRes();
    await adminCatalogHandler(
      {
        method: 'PATCH',
        headers: { cookie },
        body: { productId: 'tomato-powder', image: newImg },
      },
      okImgRes
    );
    expect(okImgRes.getStatus()).toBe(200);
    expect(updatedRows[0]).toMatchObject({ image: newImg, posterImage: newImg });

    const onUploadImage = vi.fn(async () => ({ ok: true, url: newImg }));
    const onSaveProduct = vi.fn(async () => ({ ok: true }));

    render(
      <AdminCatalogPanel
        products={[
          {
            id: 'tomato-powder',
            name: 'Tomato Powder',
            category: 'Vegetable Powder',
            tagline: 'Rich tomato powder',
            hsnCode: '071290',
            gstRatePercent: 5,
            image: '/images/products/tomato-showcase.webp',
            isActive: true,
            b2bEnabled: true,
            variants: [
              { sku: 'PRD-TOM-100', weightLabel: '100 g', pricePaise: 11900, mrpPaise: 14500, isActive: true, qtyAvailable: 100 },
            ],
          },
        ]}
        onSaveProduct={onSaveProduct}
        onSyncCatalog={vi.fn()}
        onUploadImage={onUploadImage}
        onAiAutofill={vi.fn()}
        onCreateProduct={vi.fn()}
        capabilities={{ storageConfigured: true, aiConfigured: true }}
        syncing={false}
      />
    );

    const photoInput = screen.getByLabelText(/Upload new photo for Tomato Powder/i);
    const fakePhoto = new File(['tomato-photo'], 'tomato.webp', { type: 'image/webp' });
    fireEvent.change(photoInput, { target: { files: [fakePhoto] } });

    await waitFor(() => {
      expect(onUploadImage).toHaveBeenCalledTimes(1);
      expect(onSaveProduct).toHaveBeenCalledWith({
        productId: 'tomato-powder',
        image: newImg,
        posterImage: newImg,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /Edit URL/i }));
    expect(screen.getByLabelText(/Tomato Powder image URL/i)).toHaveValue(newImg);
  });

  it('tracks batch expiry alerts, +50 restock, and Fresh Batch rotation in catalog UI & PATCH API', async () => {
    const expiredIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const soonIso = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const freshIso = new Date(Date.now() + 200 * 24 * 60 * 60 * 1000).toISOString();

    expect(getBatchExpiryStatus(expiredIso).status).toBe('expired');
    expect(getBatchExpiryStatus(soonIso).status).toBe('expiring_soon');
    expect(getBatchExpiryStatus(freshIso).status).toBe('healthy');
    expect(makeFreshBatchCode('PRD-TOM-100')).toMatch(/^BHI-\d{4}-TOM-100$/);

    // API PATCH test for batchCode & expiresAt persistence
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    const { token } = createAdminSessionToken();
    const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`;

    const batchUpdates = [];
    const fakeTx = {
      update: () => ({
        set: (payload) => {
          batchUpdates.push(payload);
          return { where: () => ({ returning: async () => [{ id: 10 }] }) };
        },
      }),
      select: () => ({
        from: () => ({
          where: () => ({ limit: async () => [{ id: 5 }] }),
        }),
      }),
    };

    let sCount = 0;
    mockGetDb.mockReturnValue({
      transaction: async (cb) => cb(fakeTx),
      select: () => ({
        from: () => {
          sCount += 1;
          if (sCount === 1) return { orderBy: async () => [{ id: 'tomato-powder', name: 'Tomato Powder', isActive: true }] };
          if (sCount === 2) {
            return {
              orderBy: async () => [
                { id: 10, productId: 'tomato-powder', sku: 'PRD-TOM-100', weightLabel: '100 g', pricePaise: 11900, mrpPaise: 14500, isActive: true },
              ],
            };
          }
          return Promise.resolve([
            {
              id: 5,
              variantId: 10,
              batchCode: 'BHI-2612-TOM-100',
              expiresAt: new Date('2027-12-15T00:00:00Z'),
              manufacturedAt: new Date('2026-12-15T00:00:00Z'),
              qtyAvailable: 150,
              qtyReserved: 0,
            },
          ]);
        },
      }),
    });

    const patchRes = createRes();
    await adminCatalogHandler(
      {
        method: 'PATCH',
        headers: { cookie },
        body: {
          productId: 'tomato-powder',
          variants: [
            {
              sku: 'PRD-TOM-100',
              pricePaise: 11900,
              mrpPaise: 14500,
              isActive: true,
              qtyAvailable: 150,
              batchCode: 'BHI-2612-TOM-100',
              expiresAt: '2027-12-15',
            },
          ],
        },
      },
      patchRes
    );
    expect(patchRes.getStatus()).toBe(200);
    expect(batchUpdates.some((u) => u.batchCode === 'BHI-2612-TOM-100' && u.qtyAvailable === 150)).toBe(true);
    expect(patchRes.getBody().products[0].variants[0].batchCode).toBe('BHI-2612-TOM-100');

    // UI +50 restock & Fresh Batch button flow
    const onSaveProduct = vi.fn(async () => ({ ok: true }));
    render(
      <AdminCatalogPanel
        products={[
          {
            id: 'tomato-powder',
            name: 'Tomato Powder',
            category: 'Vegetable Powder',
            tagline: 'Rich tomato essence',
            hsnCode: '071290',
            gstRatePercent: 5,
            shelfLifeMonths: 12,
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
                qtyAvailable: 10,
                batchCode: 'OLD-BATCH-1',
                expiresAt: soonIso,
              },
            ],
          },
        ]}
        onSaveProduct={onSaveProduct}
        onSyncCatalog={vi.fn()}
        onUploadImage={vi.fn()}
        onAiAutofill={vi.fn()}
        onCreateProduct={vi.fn()}
        capabilities={{ storageConfigured: true, aiConfigured: true }}
        syncing={false}
      />
    );

    expect(screen.getByText(/1 Expiring Batch/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Expiring Soon \(1\)/i })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(/Add 50 stock to Tomato Powder 100 g/i));
    expect(screen.getByLabelText(/Tomato Powder 100 g stock/i)).toHaveValue(60);

    fireEvent.click(screen.getByLabelText(/New batch \+50 for Tomato Powder 100 g/i));
    expect(screen.getByLabelText(/Tomato Powder 100 g stock/i)).toHaveValue(110);
    expect(screen.getByLabelText(/Tomato Powder 100 g batch code/i).value).toMatch(/^BHI-\d{4}-TOM-100$/);

    fireEvent.click(screen.getByRole('button', { name: /Save Product/i }));
    await waitFor(() => {
      expect(onSaveProduct).toHaveBeenCalledWith(
        expect.objectContaining({
          productId: 'tomato-powder',
          variants: [
            expect.objectContaining({
              sku: 'PRD-TOM-100',
              qtyAvailable: 110,
            }),
          ],
        })
      );
    });
  });

  it('dispatches Telegram + Resend order alerts cleanly with dedup lock and test_alert UI', async () => {
    expect(getNotificationCapabilities().anyConfigured).toBe(false);

    const formatted = formatOrderAlertPayloads({
      orderNumber: 'PRD-2026-881',
      shippingName: 'Riya <script>Shah</script>',
      shippingPhone: '9820012345',
      shippingAddress: 'Mumbai, Maharashtra, 400001',
      paymentMethod: 'PREPAID',
      paymentStatus: 'PAID',
      totalPaise: 47900,
      items: [{ productName: 'Tomato Powder (500 g)', quantity: 1, totalPaise: 47900 }],
    });
    expect(formatted.telegram.htmlText).not.toContain('<script>');
    expect(formatted.telegram.inlineButtons[0].url).toContain('https://wa.me/919820012345');
    expect(formatted.email.html).not.toContain('<script>');
    expect(formatted.email.subject).toContain('PRD-2026-881');

    // Unconfigured test_alert returns 503 ALERTS_NOT_CONFIGURED
    process.env.ADMIN_PASSWORD = 'ParadieseStrongAdmin!2026';
    const { token } = createAdminSessionToken();
    const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`;
    mockGetDb.mockReturnValue({});

    const noCfgRes = createRes();
    await adminSettingsHandler(
      { method: 'POST', headers: { cookie }, body: { action: 'test_alert' } },
      noCfgRes
    );
    expect(noCfgRes.getStatus()).toBe(503);
    expect(noCfgRes.getBody().code).toBe('ALERTS_NOT_CONFIGURED');

    // Configure Telegram (2 chats) + Resend Email
    process.env.TELEGRAM_BOT_TOKEN = '123456:fake-bot-token';
    process.env.TELEGRAM_CHAT_ID = '111222,-100999';
    process.env.RESEND_API_KEY = 're_fake_123';
    process.env.ALERT_EMAIL_TO = 'owner@paradiese.in';

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, id: 'email_123' }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const deliveries = await sendOrderConfirmedAlerts({
      order: {
        orderNumber: 'PRD-2026-990',
        shippingName: 'Asha Rao',
        shippingPhone: '9920329133',
        shippingAddress: 'Thane, Maharashtra, 421302',
        paymentMethod: 'COD',
        paymentStatus: 'COD_CONFIRMED',
        totalPaise: 59900,
        items: [{ productName: 'Moringa Powder (500 g)', quantity: 1, totalPaise: 59900 }],
      },
    });
    expect(deliveries.every((d) => d.ok)).toBe(true);
    // 2 Telegram targets + 1 Resend API call = 3 fetch calls
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Claim dedup test: already claimed order skips notifications cleanly
    const mockDbDup = {
      update: () => ({
        set: () => ({
          where: () => ({ returning: async () => [] }),
        }),
      }),
    };
    const dupClaim = await claimAndNotifyPrepaidOrder(mockDbDup, { orderNumber: 'PRD-2026-990' });
    expect(dupClaim.claimed).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    // Settings POST test_alert sends successfully
    const okTestRes = createRes();
    await adminSettingsHandler(
      { method: 'POST', headers: { cookie }, body: { action: 'test_alert' } },
      okTestRes
    );
    expect(okTestRes.getStatus()).toBe(200);
    expect(okTestRes.getBody().ok).toBe(true);

    // AdminSettingsPanel test button renders Active pills & triggers callback
    const onSendTestAlert = vi.fn(async () => ({ ok: true }));
    render(
      <AdminSettingsPanel
        settings={{
          announcementEnabled: true,
          announcementText: 'Free shipping',
          freeShippingThresholdPaise: 99900,
          standardShippingPaise: 6000,
          supportWhatsapp: '919920329133',
          supportEmail: 'Paradiesesundrycrunchi@gmail.com',
          showGstin: false,
          gstin: '',
          heroBannerNote: 'Small-Batch',
          maintenanceMode: false,
        }}
        onSaveSettings={vi.fn()}
        alertCapabilities={{
          telegramConfigured: true,
          emailConfigured: true,
          alertEmailTo: 'owner@paradiese.in',
        }}
        onSendTestAlert={onSendTestAlert}
      />
    );

    expect(screen.getAllByText('Active').length).toBe(2);
    fireEvent.click(screen.getByRole('button', { name: /Send Test Order Alert/i }));
    await waitFor(() => {
      expect(onSendTestAlert).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Test alert delivered!/i)).toBeInTheDocument();
    });
  });

  it('renders clean fresh empty states for zero orders and zero B2B leads and maps live DB order columns', () => {
    const { unmount } = render(
      <MemoryRouter>
        <AdminOrdersPanel orders={[]} onSaveOrder={vi.fn()} />
        <AdminB2BPanel enquiries={[]} onSaveB2B={vi.fn()} />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: /No Customer Orders Yet/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /No B2B Quote Enquiries Yet/i })).toBeInTheDocument();
    unmount();

    // Live Drizzle flat schema row (shippingName / shippingPhone / shippingAddress / totalPaise)
    render(
      <MemoryRouter>
        <AdminOrdersPanel
          orders={[
            {
              orderNumber: 'PRD-LIVE-101',
              createdAt: '2026-12-15T10:00:00.000Z',
              paymentMethod: 'COD',
              paymentStatus: 'COD_CONFIRMED',
              fulfillmentStatus: 'UNFULFILLED',
              shippingName: 'Neha Kulkarni',
              shippingPhone: '9820099112',
              shippingAddress: '12 MG Road, Bhiwandi, Maharashtra, 421302',
              shippingState: 'Maharashtra',
              shippingPincode: '421302',
              subtotalPaise: 45619,
              cgstPaise: 1140,
              sgstPaise: 1141,
              igstPaise: 0,
              shippingPaise: 6000,
              totalPaise: 53900,
              items: [
                {
                  id: 1,
                  sku: 'PRD-TOM-500',
                  productName: 'Tomato Powder (500 g)',
                  hsnCode: '071290',
                  quantity: 1,
                  totalPaise: 47900,
                },
              ],
            },
          ]}
          onSaveOrder={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.getAllByText('Neha Kulkarni').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/12 MG Road, Bhiwandi/i)).toBeInTheDocument();
    expect(screen.getByText('₹479.00')).toBeInTheDocument();
  });
});
