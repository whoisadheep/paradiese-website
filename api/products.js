import { asc, eq } from 'drizzle-orm';
import { products as fallbackCatalog } from '../src/data/products.js';
import { getDb } from '../src/db/client.js';
import {
  productsTable,
  productVariantsTable,
  storeSettingsTable,
} from '../src/db/schema.js';
import { DEFAULT_STORE_SETTINGS } from '../src/lib/commerce/storeDefaults.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=60');

  try {
    const db = getDb();
    if (!db) {
      return res.status(200).json({
        source: 'catalog-fallback',
        count: fallbackCatalog.length,
        products: fallbackCatalog,
        settings: DEFAULT_STORE_SETTINGS,
      });
    }

    const [dbProducts, dbVariants, settingsRows] = await Promise.all([
      db.select().from(productsTable).where(eq(productsTable.isActive, true)),
      db
        .select()
        .from(productVariantsTable)
        .where(eq(productVariantsTable.isActive, true))
        .orderBy(asc(productVariantsTable.weightGrams)),
      db
        .select()
        .from(storeSettingsTable)
        .where(eq(storeSettingsTable.id, 'default'))
        .limit(1),
    ]);

    const settings = settingsRows[0]
      ? { ...DEFAULT_STORE_SETTINGS, ...settingsRows[0] }
      : DEFAULT_STORE_SETTINGS;

    if (dbProducts.length === 0) {
      return res.status(200).json({
        source: 'catalog-fallback',
        count: fallbackCatalog.length,
        products: fallbackCatalog,
        settings,
      });
    }

    const fallbackById = new Map(fallbackCatalog.map((item) => [item.id, item]));
    const variantsByProduct = new Map();
    for (const v of dbVariants) {
      const list = variantsByProduct.get(v.productId) || [];
      list.push({
        sku: v.sku,
        weightLabel: v.weightLabel,
        weightGrams: v.weightGrams,
        pricePaise: v.pricePaise,
        mrpPaise: v.mrpPaise,
        b2bMinQty: v.b2bMinQty,
        inStock: v.isActive,
        isBestValue: v.weightGrams === 500,
      });
      variantsByProduct.set(v.productId, list);
    }

    const hydrated = dbProducts
      .map((p) => {
        const base = fallbackById.get(p.id) || {};
        const variants = variantsByProduct.get(p.id) || [];
        const applications = Array.isArray(p.applicationsJson)
          ? p.applicationsJson
          : base.applications || [];
        return {
          ...base,
          ...p,
          ingredients: p.ingredients || base.ingredients || `100% Pure ${p.name} (Zero additives)`,
          storage:
            p.storage ||
            base.storage ||
            'Store in a cool, dry place away from direct sunlight; reseal zipper pouch tightly.',
          sensoryNote: p.sensoryNote ?? base.sensoryNote ?? '',
          badge: p.badge ?? base.badge ?? '',
          applications,
          rating: typeof base.rating === 'number' ? base.rating : 5.0,
          reviewCount: typeof base.reviewCount === 'number' ? base.reviewCount : 0,
          reviews: Array.isArray(base.reviews) ? base.reviews : [],
          variants,
          sizes: variants.map((v) => v.weightLabel),
        };
      })
      .filter((p) => p.variants.length > 0);

    return res.status(200).json({
      source: 'postgres',
      count: hydrated.length,
      products: hydrated,
      settings,
    });
  } catch (err) {
    console.error('[products GET] Fallback used after DB error:', err?.message || err);
    return res.status(200).json({
      source: 'catalog-fallback',
      count: fallbackCatalog.length,
      products: fallbackCatalog,
      settings: DEFAULT_STORE_SETTINGS,
    });
  }
}
