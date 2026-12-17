/**
 * JSON-LD Structured Data builders and dynamic document-head metadata helpers
 * for Google Search, Rich Results, and Merchant Listings.
 */

export const SITE_ORIGIN = 'https://paradiesesundrycrunchy.com';
export const DEFAULT_SEO_TITLE = 'PARADIESE — Sundry Crunchy | Taste Never Ends';
export const DEFAULT_SEO_DESCRIPTION =
  'Thoughtfully dehydrated natural vegetable powders, spice powders, and superfood blends crafted in India for home kitchens and HoReCa wholesale supply.';
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/images/hero-composition.webp`;

/**
 * Serialize JSON-LD safely for inline <script type="application/ld+json">.
 * Escapes '<' characters to avoid script-tag breakout vulnerabilities.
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
  const siteUrl = `https://${brandInfo.website}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${siteUrl}/#organization`,
    name: `${brandInfo.name} ${brandInfo.subname}`,
    url: siteUrl,
    logo: `${siteUrl}/images/brand-logo-hi-res.webp`,
    email: brandInfo.email,
    telephone: brandInfo.phone,
    areaServed: {
      '@type': 'Country',
      name: 'IN',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: brandInfo.phone,
      email: brandInfo.email,
      contactType: 'customer service',
      areaServed: 'IN',
      availableLanguage: ['English', 'Hindi', 'Marathi'],
    },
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
 * Build Product JSON-LD for individual SKU pages and Google Merchant Listings.
 * Omits Offer price until active INR pricing is configured on variants.
 * @param {object} product
 * @param {object} brandInfo
 */
export function buildProductJsonLd(product, brandInfo) {
  const pricedVariants = (product.variants || []).filter(
    (v) => typeof v.pricePaise === 'number' && v.pricePaise > 0
  );

  const siteUrl = `https://${brandInfo.website}`;
  const rawImg = product.posterImage || product.image || '';
  const absoluteImage = /^https?:\/\//i.test(rawImg) ? rawImg : `${siteUrl}${rawImg}`;
  const productUrl = product.slug ? `${siteUrl}/products/${product.slug}` : siteUrl;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    category: product.category,
    sku: product.skuPrefix,
    url: productUrl,
    brand: {
      '@type': 'Brand',
      name: `${brandInfo.name} ${brandInfo.subname}`,
    },
    image: absoluteImage,
  };

  if (pricedVariants.length > 0) {
    const prices = pricedVariants.map((v) => v.pricePaise / 100);
    const standardShippingRupees = (
      (brandInfo.standardShippingPaise ?? 6000) / 100
    ).toFixed(2);

    schema.offers = {
      '@type': 'AggregateOffer',
      url: productUrl,
      priceCurrency: 'INR',
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      offerCount: pricedVariants.length,
      itemCondition: 'https://schema.org/NewCondition',
      availability: pricedVariants.some((v) => v.inStock)
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: `${brandInfo.name} ${brandInfo.subname}`,
      },
      shippingDetails: {
        '@type': 'OfferShippingDetails',
        shippingRate: {
          '@type': 'MonetaryAmount',
          value: standardShippingRupees,
          currency: 'INR',
        },
        shippingDestination: {
          '@type': 'DefinedRegion',
          addressCountry: 'IN',
        },
        deliveryTime: {
          '@type': 'ShippingDeliveryTime',
          handlingTime: {
            '@type': 'QuantitativeValue',
            minValue: 0,
            maxValue: 2,
            unitCode: 'DAY',
          },
          transitTime: {
            '@type': 'QuantitativeValue',
            minValue: 2,
            maxValue: 6,
            unitCode: 'DAY',
          },
        },
      },
      hasMerchantReturnPolicy: {
        '@type': 'MerchantReturnPolicy',
        applicableCountry: 'IN',
        returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
        merchantReturnDays: 2,
        returnMethod: 'https://schema.org/MerchantReturnByMail',
        returnFees: 'https://schema.org/FreeReturn',
      },
    };
  }

  return schema;
}

/**
 * Build FAQPage JSON-LD for Q&A sections on Contact / Support pages.
 * @param {Array<{q: string, a: string}>} faqs
 */
export function buildFaqJsonLd(faqs) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (faqs || []).map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  };
}

function upsertMetaTag(selector, attrName, attrValue, content) {
  if (typeof document === 'undefined' || !document.head) return;
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, attrValue);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonicalLink(href) {
  if (typeof document === 'undefined' || !document.head) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

/**
 * Synchronize page title, meta description, canonical URL, OpenGraph, and robots directives.
 */
export function applyPageSeo({
  title = DEFAULT_SEO_TITLE,
  description = DEFAULT_SEO_DESCRIPTION,
  path = '/',
  image = DEFAULT_OG_IMAGE,
  noindex = false,
} = {}) {
  if (typeof document === 'undefined') return;

  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const canonicalUrl = `${SITE_ORIGIN}${cleanPath === '//' ? '/' : cleanPath}`;
  const absoluteImage = /^https?:\/\//i.test(image)
    ? image
    : `${SITE_ORIGIN}${image.startsWith('/') ? image : `/${image}`}`;

  document.title = title;
  upsertCanonicalLink(canonicalUrl);
  upsertMetaTag('meta[name="description"]', 'name', 'description', description);
  upsertMetaTag(
    'meta[name="robots"]',
    'name',
    'robots',
    noindex ? 'noindex, nofollow' : 'index, follow'
  );

  upsertMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMetaTag('meta[property="og:image"]', 'property', 'og:image', absoluteImage);

  upsertMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  upsertMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', absoluteImage);
}
