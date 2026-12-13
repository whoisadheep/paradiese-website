import { products } from '../data/products.js';
import { getDb } from './client.js';
import {
  inventoryBatchesTable,
  productsTable,
  productVariantsTable,
  storeSettingsTable,
} from './schema.js';
import { DEFAULT_STORE_SETTINGS } from '../lib/commerce/storeDefaults.js';

/**
 * Idempotent catalog & sample inventory seed script for Lakebase Postgres on Neon.
 * Run via: `node src/db/seed.js` (requires DATABASE_URL in environment).
 */
export async function seedCatalog() {
  const db = getDb();
  if (!db) {
    throw new Error('DATABASE_URL environment variable is required to run seedCatalog().');
  }

  const now = new Date();

  for (const product of products) {
    await db
      .insert(productsTable)
      .values({
        id: product.id,
        slug: product.slug,
        skuPrefix: product.skuPrefix,
        name: product.name,
        category: product.category,
        filterCategory: product.filterCategory,
        hsnCode: product.hsnCode,
        gstRatePercent: product.gstRatePercent,
        shelfLifeMonths: product.shelfLifeMonths,
        tagline: product.tagline,
        description: product.description,
        image: product.image,
        posterImage: product.posterImage,
        ingredients: product.ingredients,
        storage: product.storage,
        sensoryNote: product.sensoryNote || null,
        badge: product.badge || null,
        applicationsJson: product.applications || [],
        b2bEnabled: product.b2bEnabled,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: productsTable.id,
        set: {
          name: product.name,
          category: product.category,
          filterCategory: product.filterCategory,
          hsnCode: product.hsnCode,
          gstRatePercent: product.gstRatePercent,
          description: product.description,
          ingredients: product.ingredients,
          storage: product.storage,
          sensoryNote: product.sensoryNote || null,
          badge: product.badge || null,
          applicationsJson: product.applications || [],
          updatedAt: now,
        },
      });

    for (const variant of product.variants) {
      const [savedVariant] = await db
        .insert(productVariantsTable)
        .values({
          productId: product.id,
          sku: variant.sku,
          weightLabel: variant.weightLabel,
          weightGrams: variant.weightGrams,
          pricePaise: variant.pricePaise,
          mrpPaise: variant.mrpPaise,
          b2bMinQty: variant.b2bMinQty,
          isActive: variant.inStock,
        })
        .onConflictDoUpdate({
          target: productVariantsTable.sku,
          set: {
            pricePaise: variant.pricePaise,
            mrpPaise: variant.mrpPaise,
            isActive: variant.inStock,
          },
        })
        .returning({ id: productVariantsTable.id });

      const expiry = new Date(now);
      expiry.setMonth(expiry.getMonth() + product.shelfLifeMonths);

      await db
        .insert(inventoryBatchesTable)
        .values({
          variantId: savedVariant.id,
          batchCode: `INIT-${product.skuCode}-01`,
          manufacturedAt: now,
          expiresAt: expiry,
          qtyAvailable: 100,
          qtyReserved: 0,
        })
        .onConflictDoNothing();
    }
  }

  await db
    .insert(storeSettingsTable)
    .values({
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: now,
    })
    .onConflictDoNothing();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedCatalog()
    .then(() => {
      console.log(`Seeded ${products.length} Paradiese products & variants successfully.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
