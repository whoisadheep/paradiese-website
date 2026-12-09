import { products as fallbackCatalog } from '../src/data/products.js';
import { getDb } from '../src/db/client.js';
import { productsTable, productVariantsTable } from '../src/db/schema.js';
import { eq } from 'drizzle-orm';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');

  try {
    const db = getDb();
    if (!db) {
      return res.status(200).json({
        source: 'catalog-fallback',
        count: fallbackCatalog.length,
        products: fallbackCatalog,
      });
    }

    const dbProducts = await db
      .select()
      .from(productsTable)
      .where(eq(productsTable.isActive, true));

    const dbVariants = await db
      .select()
      .from(productVariantsTable)
      .where(eq(productVariantsTable.isActive, true));

    if (dbProducts.length === 0) {
      return res.status(200).json({
        source: 'catalog-fallback',
        count: fallbackCatalog.length,
        products: fallbackCatalog,
      });
    }

    const variantsByProduct = new Map();
    for (const v of dbVariants) {
      const list = variantsByProduct.get(v.productId) || [];
      list.push(v);
      variantsByProduct.set(v.productId, list);
    }

    const hydrated = dbProducts.map((p) => ({
      ...p,
      variants: variantsByProduct.get(p.id) || [],
    }));

    return res.status(200).json({
      source: 'postgres',
      count: hydrated.length,
      products: hydrated,
    });
  } catch {
    return res.status(200).json({
      source: 'catalog-fallback',
      count: fallbackCatalog.length,
      products: fallbackCatalog,
    });
  }
}
