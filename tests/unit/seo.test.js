import { afterEach, describe, expect, it } from 'vitest';
import { brandInfo, products } from '../../src/data/products';
import { buildSitemapXml } from '../../scripts/generate-sitemap.mjs';
import {
  applyPageSeo,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildProductJsonLd,
  safeJsonLdStringify,
} from '../../src/lib/commerce/seo';

afterEach(() => {
  applyPageSeo();
});

describe('JSON-LD SEO Builders & Dynamic Metadata', () => {
  it('builds valid Organization schema with Head Office postal address & IN contactPoint', () => {
    const org = buildOrganizationJsonLd(brandInfo);
    expect(org['@type']).toBe('Organization');
    expect(org.address.postalCode).toBe('421302');
    expect(org.address.addressCountry).toBe('IN');
    expect(org.contactPoint.areaServed).toBe('IN');
  });

  it('includes AggregateOffer, INR shippingDetails, and returnPolicy when variants are priced', () => {
    const pricedSchema = buildProductJsonLd(products[0], brandInfo);
    expect(pricedSchema.offers.priceCurrency).toBe('INR');
    expect(Number(pricedSchema.offers.lowPrice)).toBeGreaterThan(0);
    expect(Number(pricedSchema.offers.highPrice)).toBeGreaterThan(Number(pricedSchema.offers.lowPrice));
    expect(pricedSchema.offers.shippingDetails.shippingDestination.addressCountry).toBe('IN');
    expect(pricedSchema.offers.hasMerchantReturnPolicy.applicableCountry).toBe('IN');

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

  it('builds valid FAQPage schema for Contact & Support Q&A', () => {
    const faqSchema = buildFaqJsonLd([
      { q: 'Shelf life?', a: '12 months sealed.' },
    ]);
    expect(faqSchema['@type']).toBe('FAQPage');
    expect(faqSchema.mainEntity).toHaveLength(1);
    expect(faqSchema.mainEntity[0]['@type']).toBe('Question');
  });

  it('updates canonical URL, meta description, and noindex directives per route', () => {
    applyPageSeo({
      title: 'Dehydrated Tomato Powder | PARADIESE',
      description: 'Pure sun-dried tomato powder for Indian kitchens.',
      path: '/products/tomato-powder',
      noindex: false,
    });

    expect(document.title).toBe('Dehydrated Tomato Powder | PARADIESE');
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
      'https://paradiesesundrycrunchy.com/products/tomato-powder'
    );
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Pure sun-dried tomato powder for Indian kitchens.'
    );
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index, follow'
    );

    applyPageSeo({
      title: 'Admin Portal',
      description: 'Private admin view',
      path: '/admin',
      noindex: true,
    });
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow'
    );
  });

  it('generates sitemap.xml containing every product slug and excluding private routes', () => {
    const xml = buildSitemapXml();
    expect(xml).toContain('<loc>https://paradiesesundrycrunchy.com/</loc>');
    expect(xml).toContain('<loc>https://paradiesesundrycrunchy.com/wholesale</loc>');
    expect(xml).toContain(`<loc>https://paradiesesundrycrunchy.com/products/${products[0].slug}</loc>`);
    expect(xml).not.toContain('/admin');
    expect(xml).not.toContain('/checkout');
  });
});
