import { describe, expect, it } from 'vitest';
import { brandInfo, products } from '../../src/data/products';
import {
  buildOrganizationJsonLd,
  buildProductJsonLd,
  safeJsonLdStringify,
} from '../../src/lib/commerce/seo';

describe('JSON-LD SEO Builders', () => {
  it('builds valid Organization schema with Head Office postal address', () => {
    const org = buildOrganizationJsonLd(brandInfo);
    expect(org['@type']).toBe('Organization');
    expect(org.address.postalCode).toBe('421302');
    expect(org.address.addressCountry).toBe('IN');
  });

  it('includes AggregateOffer when variants are priced and omits Offer when unpriced', () => {
    const pricedSchema = buildProductJsonLd(products[0], brandInfo);
    expect(pricedSchema.offers.priceCurrency).toBe('INR');
    expect(Number(pricedSchema.offers.lowPrice)).toBeGreaterThan(0);
    expect(Number(pricedSchema.offers.highPrice)).toBeGreaterThan(Number(pricedSchema.offers.lowPrice));

    const unpricedProduct = {
      ...products[0],
      variants: products[0].variants.map((v) => ({ ...v, pricePaise: null })),
    };
    const unpricedSchema = buildProductJsonLd(unpricedProduct, brandInfo);
    expect(unpricedSchema.offers).toBeUndefined();
  });

  it('escapes angle brackets in JSON-LD serialization to block script breakout XSS', () => {
    const serialized = safeJsonLdStringify({ name: '</script><script>alert(1)</script>' });
    expect(serialized).not.toContain('<');
    expect(serialized).toContain('\\u003c/script>');
  });
});
