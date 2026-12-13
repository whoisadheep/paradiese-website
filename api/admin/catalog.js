import { asc, eq } from 'drizzle-orm';
import { getDb } from '../../src/db/client.js';
import {
  inventoryBatchesTable,
  productsTable,
  productVariantsTable,
} from '../../src/db/schema.js';
import { seedCatalog } from '../../src/db/seed.js';
import { requireAdminSession } from '../../src/lib/commerce/adminAuth.js';
import { adminCatalogPatchSchema } from '../../src/lib/commerce/schemas.js';

async function loadFullCatalog(db) {
  const [dbProducts, dbVariants, dbBatches] = await Promise.all([
    db.select().from(productsTable).orderBy(asc(productsTable.name)),
    db.select().from(productVariantsTable).orderBy(asc(productVariantsTable.weightGrams)),
    db.select().from(inventoryBatchesTable),
  ]);

  const batchByVariantId = new Map();
  for (const b of dbBatches) {
    const prev = batchByVariantId.get(b.variantId);
    if (!prev || b.id < prev.id) {
      batchByVariantId.set(b.variantId, b);
    }
  }

  const variantsByProduct = new Map();
  for (const v of dbVariants) {
    const batch = batchByVariantId.get(v.id);
    const enriched = {
      ...v,
      batchCode: batch?.batchCode || `BATCH-${v.sku}`,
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
      return res.status(200).json({ ok: true, count: catalog.length, products: catalog });
    } catch (err) {
      console.error('[admin/catalog GET] Error:', err?.message || err);
      return res.status(500).json({ error: 'Unable to load product catalog.' });
    }
  }

  if (req.method === 'POST') {
    if (req.body?.action === 'seed_sync') {
      try {
        await seedCatalog();
        const catalog = await loadFullCatalog(db);
        return res.status(200).json({ ok: true, synced: true, products: catalog });
      } catch (err) {
        console.error('[admin/catalog seed_sync] Error:', err?.message || err);
        return res.status(500).json({ error: 'Catalog sync failed.' });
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

            if (updatedVar && typeof v.qtyAvailable === 'number') {
              const existingBatches = await tx
                .select({ id: inventoryBatchesTable.id })
                .from(inventoryBatchesTable)
                .where(eq(inventoryBatchesTable.variantId, updatedVar.id))
                .limit(1);

              if (existingBatches.length > 0) {
                await tx
                  .update(inventoryBatchesTable)
                  .set({ qtyAvailable: v.qtyAvailable })
                  .where(eq(inventoryBatchesTable.id, existingBatches[0].id));
              } else {
                const now = new Date();
                const expiresAt = new Date(now);
                expiresAt.setMonth(expiresAt.getMonth() + 12);
                await tx.insert(inventoryBatchesTable).values({
                  variantId: updatedVar.id,
                  batchCode: `BATCH-${v.sku}`,
                  manufacturedAt: now,
                  expiresAt,
                  qtyAvailable: v.qtyAvailable,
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
