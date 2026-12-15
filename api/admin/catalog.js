import { asc, eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import {
  inventoryBatchesTable,
  productsTable,
  productVariantsTable,
} from '../../src/db/schema.js';
import { seedCatalog } from '../../src/db/seed.js';
import { requireAdminSession } from '../../src/lib/commerce/adminAuth.js';
import {
  extractProductDraftFromImage,
  isAiAutofillConfigured,
  toProductSlug,
} from '../../src/lib/commerce/aiAutofill.js';
import {
  adminAiAutofillSchema,
  adminCatalogPatchSchema,
  adminCreateProductSchema,
  adminImageUploadSchema,
} from '../../src/lib/commerce/schemas.js';
import { isStorageConfigured, uploadProductImage } from '../../src/lib/commerce/storage.js';

async function loadFullCatalog(db) {
  const [dbProducts, dbVariants, dbBatches] = await Promise.all([
    db.select().from(productsTable).orderBy(asc(productsTable.name)),
    db.select().from(productVariantsTable).orderBy(asc(productVariantsTable.weightGrams)),
    db.select().from(inventoryBatchesTable),
  ]);

  const batchByVariantId = new Map();
  for (const b of dbBatches) {
    const prev = batchByVariantId.get(b.variantId);
    if (!prev) {
      batchByVariantId.set(b.variantId, b);
      continue;
    }
    const prevExp = prev.expiresAt ? new Date(prev.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
    const curExp = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
    if (curExp < prevExp || (curExp === prevExp && b.id < prev.id)) {
      batchByVariantId.set(b.variantId, b);
    }
  }

  const variantsByProduct = new Map();
  for (const v of dbVariants) {
    const batch = batchByVariantId.get(v.id);
    const enriched = {
      ...v,
      batchCode: batch?.batchCode || `BATCH-${v.sku}`,
      manufacturedAt: batch?.manufacturedAt ? new Date(batch.manufacturedAt).toISOString() : null,
      expiresAt: batch?.expiresAt ? new Date(batch.expiresAt).toISOString() : null,
      qtyAvailable: batch?.qtyAvailable ?? 100,
      qtyReserved: batch?.qtyReserved ?? 0,
    };
    const list = variantsByProduct.get(v.productId) || [];
    list.push(enriched);
    variantsByProduct.set(v.productId, list);
  }

  return dbProducts.map((p) => ({
    ...p,
    variants: variantsByProduct.get(p.id) || [],
  }));
}

export default async function handler(req, res) {
  const session = requireAdminSession(req, res);
  if (!session) return undefined;

  const db = getDb();
  if (!db) {
    return res.status(503).json({ error: 'Database is not configured.', code: 'DB_NOT_CONFIGURED' });
  }

  if (req.method === 'GET') {
    try {
      const catalog = await loadFullCatalog(db);
      return res.status(200).json({
        ok: true,
        count: catalog.length,
        products: catalog,
        capabilities: {
          storageConfigured: isStorageConfigured(),
          aiConfigured: isAiAutofillConfigured(),
        },
      });
    } catch (err) {
      console.error('[admin/catalog GET] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to load product catalog.' });
    }
  }

  if (req.method === 'POST') {
    const action = req.body?.action;

    if (action === 'seed_sync') {
      try {
        await seedCatalog();
        const catalog = await loadFullCatalog(db);
        return res.status(200).json({
          ok: true,
          synced: true,
          products: catalog,
          capabilities: {
            storageConfigured: isStorageConfigured(),
            aiConfigured: isAiAutofillConfigured(),
          },
        });
      } catch (err) {
        console.error('[admin/catalog seed_sync] Error:', err?.message || err);
        return res.status(500).json({ error: 'Catalog sync failed.' });
      }
    }

    if (action === 'upload_image') {
      const parsed = adminImageUploadSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid image upload payload.',
        });
      }
      try {
        const uploaded = await uploadProductImage(parsed.data);
        return res.status(200).json({ ok: true, ...uploaded });
      } catch (err) {
        const statusCode =
          err?.code === 'STORAGE_NOT_CONFIGURED'
            ? 503
            : err?.code === 'INVALID_IMAGE_SIZE' || err?.code === 'UNSUPPORTED_IMAGE_TYPE'
              ? 400
              : 500;
        console.error('[admin/catalog upload_image] Error:', err?.message || err);
        return res.status(statusCode).json({
          error: err?.message || 'Image upload failed.',
          code: err?.code || 'UPLOAD_FAILED',
        });
      }
    }

    if (action === 'ai_autofill') {
      const parsed = adminAiAutofillSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid image payload for AI autofill.',
        });
      }
      try {
        const result = await extractProductDraftFromImage(parsed.data);
        return res.status(200).json({ ok: true, ...result });
      } catch (err) {
        const statusCode =
          err?.code === 'AI_NOT_CONFIGURED'
            ? 503
            : err?.code === 'AI_CREDITS_REQUIRED'
              ? 402
              : 502;
        console.error('[admin/catalog ai_autofill] Error:', err?.message || err);
        return res.status(statusCode).json({
          error: err?.message || 'AI product autofill failed.',
          code: err?.code || 'AI_AUTOFILL_FAILED',
          recoveryUrl: err?.recoveryUrl || undefined,
        });
      }
    }

    if (action === 'create_product') {
      const parsed = adminCreateProductSchema.safeParse(req.body?.product ?? req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Validation failed for new product.',
          issues: parsed.error.issues,
        });
      }

      const input = parsed.data;
      const slug = input.slug || toProductSlug(input.name);
      const skuPrefixRaw =
        input.skuPrefix ||
        `PRD-${slug.replace(/[^a-z0-9]/g, '').toUpperCase().slice(0, 4) || 'NEW'}`;
      const skuPrefix = skuPrefixRaw.startsWith('PRD-') ? skuPrefixRaw : `PRD-${skuPrefixRaw}`;
      const posterImage = input.posterImage || input.image;

      try {
        const existing = await db
          .select({ id: productsTable.id, slug: productsTable.slug, skuPrefix: productsTable.skuPrefix })
          .from(productsTable);
        if (existing.some((p) => p.id === slug || p.slug === slug)) {
          return res.status(409).json({
            error: `A product with slug "${slug}" already exists. Change the slug or product name.`,
          });
        }
        const safePrefix = existing.some((p) => p.skuPrefix === skuPrefix)
          ? `${skuPrefix.slice(0, 11)}-${Date.now().toString(36).slice(-4).toUpperCase()}`
          : skuPrefix;

        await db.transaction(async (tx) => {
          const now = new Date();
          const expiresAt = new Date(now);
          expiresAt.setMonth(expiresAt.getMonth() + input.shelfLifeMonths);

          await tx.insert(productsTable).values({
            id: slug,
            slug,
            skuPrefix: safePrefix,
            name: input.name,
            category: input.category,
            filterCategory: input.filterCategory,
            hsnCode: input.hsnCode,
            gstRatePercent: input.gstRatePercent,
            shelfLifeMonths: input.shelfLifeMonths,
            tagline: input.tagline,
            description: input.description,
            image: input.image,
            posterImage,
            ingredients: input.ingredients,
            storage: input.storage,
            sensoryNote: input.sensoryNote || null,
            badge: input.badge || null,
            applicationsJson: input.applications,
            b2bEnabled: input.b2bEnabled,
            isActive: input.isActive,
          });

          for (const variant of input.variants) {
            const safeMrp = Math.max(variant.mrpPaise, variant.pricePaise);
            const sku = `${safePrefix}-${variant.weightGrams}`;
            const [insertedVar] = await tx
              .insert(productVariantsTable)
              .values({
                productId: slug,
                sku,
                weightLabel: variant.weightLabel,
                weightGrams: variant.weightGrams,
                pricePaise: variant.pricePaise,
                mrpPaise: safeMrp,
                b2bMinQty: variant.b2bMinQty,
                isActive: variant.isActive,
              })
              .returning({ id: productVariantsTable.id });

            if (insertedVar) {
              await tx.insert(inventoryBatchesTable).values({
                variantId: insertedVar.id,
                batchCode: `BATCH-${sku}`,
                manufacturedAt: now,
                expiresAt,
                qtyAvailable: variant.qtyAvailable,
                qtyReserved: 0,
              });
            }
          }
        });

        const catalog = await loadFullCatalog(db);
        const created = catalog.find((p) => p.id === slug) || null;
        return res.status(201).json({ ok: true, created, products: catalog });
      } catch (err) {
        console.error('[admin/catalog create_product] Error:', err?.message || err);
        return res.status(500).json({ error: 'Unable to create product in database.' });
      }
    }

    return res.status(400).json({ error: 'Unsupported catalog action.' });
  }

  if (req.method === 'PATCH') {
    const parsed = adminCatalogPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        issues: parsed.error.issues,
      });
    }

    const data = parsed.data;
    if (!data.productId) {
      return res.status(400).json({ error: 'productId is required.' });
    }

    try {
      await db.transaction(async (tx) => {
        const prodUpdates = { updatedAt: new Date() };
        if (data.productName !== undefined) prodUpdates.name = data.productName;
        if (data.tagline !== undefined) prodUpdates.tagline = data.tagline;
        if (data.description !== undefined) prodUpdates.description = data.description;
        if (data.image !== undefined) {
          prodUpdates.image = data.image;
          prodUpdates.posterImage = data.posterImage || data.image;
        } else if (data.posterImage !== undefined) {
          prodUpdates.posterImage = data.posterImage;
        }
        if (data.isActive !== undefined) prodUpdates.isActive = data.isActive;
        if (data.b2bEnabled !== undefined) prodUpdates.b2bEnabled = data.b2bEnabled;

        await tx
          .update(productsTable)
          .set(prodUpdates)
          .where(eq(productsTable.id, data.productId));

        if (Array.isArray(data.variants)) {
          for (const v of data.variants) {
            const safeMrp = Math.max(v.mrpPaise, v.pricePaise);
            const [updatedVar] = await tx
              .update(productVariantsTable)
              .set({
                pricePaise: v.pricePaise,
                mrpPaise: safeMrp,
                isActive: v.isActive,
              })
              .where(eq(productVariantsTable.sku, v.sku))
              .returning({ id: productVariantsTable.id });

            const hasBatchChange =
              typeof v.qtyAvailable === 'number' ||
              v.batchCode !== undefined ||
              v.expiresAt !== undefined ||
              v.manufacturedAt !== undefined;

            if (updatedVar && hasBatchChange) {
              const existingBatches = await tx
                .select({ id: inventoryBatchesTable.id })
                .from(inventoryBatchesTable)
                .where(eq(inventoryBatchesTable.variantId, updatedVar.id))
                .limit(1);

              const now = new Date();
              const parsedMfg = v.manufacturedAt
                ? new Date(`${v.manufacturedAt.slice(0, 10)}T00:00:00Z`)
                : null;
              const parsedExp = v.expiresAt
                ? new Date(`${v.expiresAt.slice(0, 10)}T00:00:00Z`)
                : null;

              if (existingBatches.length > 0) {
                const batchUpdates = {};
                if (typeof v.qtyAvailable === 'number') batchUpdates.qtyAvailable = v.qtyAvailable;
                if (v.batchCode) batchUpdates.batchCode = v.batchCode;
                if (parsedMfg && !Number.isNaN(parsedMfg.getTime())) {
                  batchUpdates.manufacturedAt = parsedMfg;
                }
                if (parsedExp && !Number.isNaN(parsedExp.getTime())) {
                  batchUpdates.expiresAt = parsedExp;
                }
                if (Object.keys(batchUpdates).length > 0) {
                  await tx
                    .update(inventoryBatchesTable)
                    .set(batchUpdates)
                    .where(eq(inventoryBatchesTable.id, existingBatches[0].id));
                }
              } else {
                const fallbackExp = new Date(now);
                fallbackExp.setMonth(fallbackExp.getMonth() + 12);
                await tx.insert(inventoryBatchesTable).values({
                  variantId: updatedVar.id,
                  batchCode: v.batchCode || `BATCH-${v.sku}`,
                  manufacturedAt:
                    parsedMfg && !Number.isNaN(parsedMfg.getTime()) ? parsedMfg : now,
                  expiresAt:
                    parsedExp && !Number.isNaN(parsedExp.getTime()) ? parsedExp : fallbackExp,
                  qtyAvailable: typeof v.qtyAvailable === 'number' ? v.qtyAvailable : 100,
                  qtyReserved: 0,
                });
              }
            }
          }
        }
      });

      const catalog = await loadFullCatalog(db);
      return res.status(200).json({ ok: true, products: catalog });
    } catch (err) {
      console.error('[admin/catalog PATCH] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to update product.' });
    }
  }

  res.setHeader('Allow', 'GET, POST, PATCH');
  return res.status(405).json({ error: 'Method not allowed' });
}
