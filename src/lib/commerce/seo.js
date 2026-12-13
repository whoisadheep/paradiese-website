/**
 * JSON-LD Structured Data builders for Google Rich Results and Merchant Feeds.
 * Escapes '<' characters to avoid script-tag breakout vulnerabilities.
 */

/**
 * Serialize JSON-LD safely for inline <script type="application/ld+json">.
 * @param {unknown} data
 * @returns {string}
 */
export function safeJsonLdStringify(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

/**
 * Build Organization JSON-LD from centralized brandInfo.
 * @param {object} brandInfo
 */
export function buildOrganizationJsonLd(brandInfo) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: `${brandInfo.name} ${brandInfo.subname}`,
    url: `https://${brandInfo.website}`,
    logo: `https://${brandInfo.website}/images/brand-logo-hi-res.webp`,
    email: brandInfo.email,
    telephone: brandInfo.phone,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${brandInfo.headOffice.line1}, ${brandInfo.headOffice.line2}`,
      addressLocality: 'Bhiwandi, Thane',
      addressRegion: 'Maharashtra',
      postalCode: '421302',
      addressCountry: 'IN',
    },
  };
}

/**
 * Build Product JSON-LD for individual SKU pages and Google Shopping feeds.
 * Omits Offer price until active INR pricing is configured on variants.
 * @param {object} product
 * @param {object} brandInfo
 */
export function buildProductJsonLd(product, brandInfo) {
  const pricedVariants = (product.variants || []).filter(
    (v) => typeof v.pricePaise === 'number' && v.pricePaise > 0
  );

  const rawImg = product.posterImage || product.image || '';
  const absoluteImage = /^https?:\/\//i.test(rawImg)
    ? rawImg
    : `https://${brandInfo.website}${rawImg}`;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    category: product.category,
    sku: product.skuPrefix,
    brand: {
      '@type': 'Brand',
      name: `${brandInfo.name} ${brandInfo.subname}`,
    },
    image: absoluteImage,
  };

  if (pricedVariants.length > 0) {
    const prices = pricedVariants.map((v) => v.pricePaise / 100);
    schema.offers = {
      '@type': 'AggregateOffer',
      priceCurrency: 'INR',
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: pricedVariants.length,
      availability: pricedVariants.some((v) => v.inStock)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    };
  }

  return schema;
}
