import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { brandInfo, productCategories, products } from '../../src/data/products';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('Catalog & Compliance Data Integrity', () => {
  it('contains all 15 expected products with unique ids, slugs, and skuPrefixes', () => {
    expect(products).toHaveLength(15);

    const ids = new Set(products.map((p) => p.id));
    const slugs = new Set(products.map((p) => p.slug));
    const skuPrefixes = new Set(products.map((p) => p.skuPrefix));

    expect(ids.size).toBe(15);
    expect(slugs.size).toBe(15);
    expect(skuPrefixes.size).toBe(15);
  });

  it('assigns valid category filters, HSN codes, sample MRPs/prices, and 4 unique SKUs per product', () => {
    const validFilterIds = new Set(productCategories.filter((c) => c.id !== 'all').map((c) => c.id));
    const allSkus = new Set();

    for (const product of products) {
      expect(validFilterIds.has(product.filterCategory)).toBe(true);
      expect(product.hsnCode).toMatch(/^\d{6,8}$/);
      expect(product.gstRatePercent).toBe(5);
      expect(product.variants).toHaveLength(4);
      expect(product.sizes).toEqual(['100 g', '200 g', '500 g', '1 kg']);

      for (const variant of product.variants) {
        expect(allSkus.has(variant.sku)).toBe(false);
        allSkus.add(variant.sku);
        expect(variant.weightGrams).toBeGreaterThan(0);
        expect(variant.pricePaise).toBeGreaterThan(0);
        expect(variant.mrpPaise).toBeGreaterThanOrEqual(variant.pricePaise);
      }
    }

    expect(allSkus.size).toBe(60);
  });

  it('references existing product showcase and poster WebP assets on disk', () => {
    for (const product of products) {
      const showcasePath = path.join(PUBLIC_DIR, product.image.replace(/^\//, ''));
      const posterPath = path.join(PUBLIC_DIR, product.posterImage.replace(/^\//, ''));
      expect(fs.existsSync(showcasePath), `Missing showcase image: ${product.image}`).toBe(true);
      expect(fs.existsSync(posterPath), `Missing poster image: ${product.posterImage}`).toBe(true);
    }
  });

  it('retains verified contact, head office, and 14-digit FSSAI placeholder in brandInfo', () => {
    expect(brandInfo.email).toBe('Paradiesesundrycrunchi@gmail.com');
    expect(brandInfo.whatsapp).toBe('919920329133');
    expect(brandInfo.headOffice.cityStateZip).toContain('421302');
    expect(brandInfo.compliance.countryOfOrigin).toBe('India');
    expect(brandInfo.compliance.fssaiLicenseNumber).toMatch(/^\d{14}$/);
  });
});
