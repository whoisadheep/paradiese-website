import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { brandInfo, productCategories, products } from '../src/data/products.js';

const STATIC_ROUTES = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/shop', changefreq: 'daily', priority: '0.9' },
  { path: '/combos', changefreq: 'weekly', priority: '0.8' },
  { path: '/wholesale', changefreq: 'weekly', priority: '0.85' },
  { path: '/about', changefreq: 'monthly', priority: '0.7' },
  { path: '/contact', changefreq: 'monthly', priority: '0.7' },
  { path: '/policies/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/policies/terms', changefreq: 'yearly', priority: '0.3' },
  { path: '/policies/shipping', changefreq: 'yearly', priority: '0.4' },
  { path: '/policies/refund-cancellation', changefreq: 'yearly', priority: '0.4' },
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildSitemapXml(origin = `https://${brandInfo.website}`) {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const lastmod = new Date().toISOString().slice(0, 10);

  const urls = [...STATIC_ROUTES];

  for (const cat of productCategories) {
    if (!cat?.id || cat.id === 'all') continue;
    urls.push({
      path: `/collections/${cat.id}`,
      changefreq: 'weekly',
      priority: '0.85',
    });
  }

  for (const prod of products) {
    if (!prod?.slug) continue;
    urls.push({
      path: `/products/${prod.slug}`,
      changefreq: 'weekly',
      priority: '0.9',
    });
  }

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(`${cleanOrigin}${entry.path}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    ),
    '</urlset>',
    '',
  ];

  return lines.join('\n');
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outPath = path.resolve(__dirname, '../public/sitemap.xml');
  const xml = buildSitemapXml();
  fs.writeFileSync(outPath, xml, 'utf8');
  console.log(`[sitemap] Generated ${outPath} cleanly.`);
}
