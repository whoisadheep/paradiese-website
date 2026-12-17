import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Filter,
  Package,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { comboBundles, productCategories } from '../data/products';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import SmartImage from '../components/SmartImage';
import { usePageSeo } from '../hooks/usePageSeo';
import { sanitizePlainText } from '../lib/commerce/schemas';
import { formatInr } from '../lib/commerce/money';

const CULINARY_FILTERS = [
  { id: 'all', label: 'All Kitchen Uses' },
  { id: 'soups', label: 'Soups & Broths' },
  { id: 'curries', label: 'Curries & Dals' },
  { id: 'snacks', label: 'Snacks & Rubs' },
  { id: 'smoothies', label: 'Smoothies & Teas' },
  { id: 'baking', label: 'Baking & Purees' },
];

const PRICE_FILTERS = [
  { id: 'all', label: 'All Prices (100 g)' },
  { id: 'under-125', label: 'Under ₹125' },
  { id: '125-150', label: '₹125 – ₹150' },
  { id: 'above-150', label: '₹150+' },
];

const CATEGORY_PREVIEW_IMAGES = {
  all: [
    '/images/products/tomato-showcase.webp',
    '/images/products/kashmiri-chilli-showcase.webp',
    '/images/products/moringa-showcase.webp',
  ],
  vegetable: [
    '/images/products/tomato-showcase.webp',
    '/images/products/onion-showcase.webp',
    '/images/products/garlic-showcase.webp',
  ],
  spice: [
    '/images/products/kashmiri-chilli-showcase.webp',
    '/images/products/dhaniya-showcase.webp',
    '/images/products/jeera-whole-showcase.webp',
  ],
  superfood: [
    '/images/products/moringa-showcase.webp',
    '/images/products/amla-showcase.webp',
    '/images/products/dehydrated-fruits-mix-showcase.webp',
  ],
};

function matchesCulinary(product, useId) {
  if (useId === 'all') return true;
  const joined = `${(product.applications || []).join(' ')} ${product.sensoryNote || ''}`.toLowerCase();
  if (useId === 'soups') return joined.includes('soup') || joined.includes('broth');
  if (useId === 'curries') {
    return joined.includes('curr') || joined.includes('dal') || joined.includes('sabzi');
  }
  if (useId === 'snacks') {
    return joined.includes('snack') || joined.includes('marinade') || joined.includes('rub');
  }
  if (useId === 'smoothies') {
    return joined.includes('smoothie') || joined.includes('tea') || joined.includes('drink');
  }
  if (useId === 'baking') {
    return joined.includes('baking') || joined.includes('baby') || joined.includes('roti');
  }
  return true;
}

function matchesPrice(product, priceId) {
  const priceRupees = product.variants[0].pricePaise / 100;
  if (priceId === 'under-125') return priceRupees < 125;
  if (priceId === '125-150') return priceRupees >= 125 && priceRupees <= 150;
  if (priceId === 'above-150') return priceRupees > 150;
  return true;
}

// Baymard weighted popularity score prevents 1-review items outranking proven best-sellers
function weightedPopularityScore(product) {
  return (product.rating ?? 5) * Math.log((product.reviewCount ?? 0) + 1);
}

export default function ShopPage() {
  const { products } = useStore();
  const { category } = useParams();
  const activeCategory = category || 'all';

  const [filterState, setFilterState] = useState({
    category: activeCategory,
    culinaryUse: 'all',
    priceRange: 'all',
    searchQuery: '',
  });
  const culinaryUse = filterState.category === activeCategory ? filterState.culinaryUse : 'all';
  const priceRange = filterState.category === activeCategory ? filterState.priceRange : 'all';
  const searchQuery = filterState.category === activeCategory ? filterState.searchQuery : '';

  const setCulinaryUse = (next) =>
    setFilterState({ category: activeCategory, culinaryUse: next, priceRange, searchQuery });
  const setPriceRange = (next) =>
    setFilterState({ category: activeCategory, culinaryUse, priceRange: next, searchQuery });
  const setSearchQuery = (next) =>
    setFilterState({ category: activeCategory, culinaryUse, priceRange, searchQuery: next });

  const [sortBy, setSortBy] = useState('popular');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const categoryMeta = useMemo(
    () => productCategories.find((c) => c.id === activeCategory),
    [activeCategory]
  );
  const isUnknownCategory = Boolean(category && !categoryMeta);
  const resolvedMeta = categoryMeta || productCategories[0];

  usePageSeo({
    title: `${isUnknownCategory ? 'Collection Not Found' : resolvedMeta.label} | PARADIESE — Sundry Crunchy`,
    description: resolvedMeta.tagline
      ? `${resolvedMeta.label} — ${resolvedMeta.tagline}. Pure dehydrated Indian powders with pan-India delivery.`
      : 'Browse pure dehydrated vegetable powders, spice blends, and superfood powders from Paradiese Sundry Crunchy.',
    path: category ? `/collections/${category}` : '/shop',
    noindex: isUnknownCategory,
  });

  const cleanSearch = useMemo(
    () => sanitizePlainText(searchQuery, 60).toLowerCase(),
    [searchQuery]
  );

  const filteredProducts = useMemo(() => {
    const base = products.filter((p) => {
      if (activeCategory !== 'all' && p.filterCategory !== activeCategory) return false;
      if (!matchesCulinary(p, culinaryUse)) return false;
      if (!matchesPrice(p, priceRange)) return false;
      if (cleanSearch) {
        const hay = `${p.name} ${p.category} ${p.sensoryNote || ''} ${p.applications.join(' ')}`.toLowerCase();
        if (!hay.includes(cleanSearch)) return false;
      }
      return true;
    });

    const sorted = [...base];
    if (sortBy === 'price-asc') {
      sorted.sort((a, b) => a.variants[0].pricePaise - b.variants[0].pricePaise);
    } else if (sortBy === 'price-desc') {
      sorted.sort((a, b) => b.variants[0].pricePaise - a.variants[0].pricePaise);
    } else if (sortBy === 'name-asc') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      sorted.sort((a, b) => weightedPopularityScore(b) - weightedPopularityScore(a));
    }
    return sorted;
  }, [activeCategory, culinaryUse, priceRange, cleanSearch, sortBy, products]);

  const hasSubFilters = culinaryUse !== 'all' || priceRange !== 'all' || cleanSearch.length > 0;
  const resetAllFilters = () =>
    setFilterState({
      category: activeCategory,
      culinaryUse: 'all',
      priceRange: 'all',
      searchQuery: '',
    });

  const previewThumbs = CATEGORY_PREVIEW_IMAGES[resolvedMeta.id] || CATEGORY_PREVIEW_IMAGES.all;
  const lowestPricePaise = Math.min(...products.map((p) => p.variants[0].pricePaise));

  return (
    <section className="pt-26 sm:pt-32 lg:pt-36 pb-20 bg-ivory min-h-[75vh]">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-forest font-medium inline-flex items-center gap-1">
            <ArrowLeft size={13} />
            Home
          </Link>
          <span>/</span>
          {activeCategory === 'all' ? (
            <span className="text-dark font-semibold">All Products</span>
          ) : (
            <>
              <Link to="/shop" className="hover:text-forest font-medium">
                Shop
              </Link>
              <span>/</span>
              <span className="text-dark font-semibold">
                {isUnknownCategory ? 'Collection' : resolvedMeta.label}
              </span>
            </>
          )}
        </nav>

        {/* Editorial Catalog Hero Header */}
        <div className="rounded-3xl bg-cream/65 border border-forest/10 p-6 sm:p-8 lg:p-10 mb-7 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-leaf mb-2.5">
              <Sparkles size={13} />
              <span>100% Pure &amp; Dehydrated • Zero Fillers</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-dark tracking-tight leading-[1.08]">
              {isUnknownCategory ? 'Collection Not Found' : resolvedMeta.label}
            </h1>
            <p className="text-sm sm:text-base text-muted mt-2.5 max-w-2xl leading-relaxed">
              {isUnknownCategory
                ? `We couldn't find a category called "${activeCategory}". Browse all pantry powders below.`
                : resolvedMeta.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-dark/85">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Package size={14} className="text-forest" />
                From {formatInr(lowestPricePaise)} (100 g)
              </span>
              <span className="hidden sm:inline text-muted">•</span>
              <span className="text-muted">500 g ★ Best Value saves up to 20%/100g</span>
              <span className="hidden sm:inline text-muted">•</span>
              <span className="text-forest font-semibold">Free PAN-India shipping ₹999+</span>
            </div>
          </div>

          <div className="lg:col-span-4 grid grid-cols-3 gap-2.5">
            {previewThumbs.map((imgSrc, idx) => (
              <SmartImage
                key={`${imgSrc}-${idx}`}
                src={imgSrc}
                alt="Paradiese Sundry Crunchy pouch"
                containerClassName="aspect-[4/3] rounded-2xl border border-forest/10 bg-[#EFEAD9] dark:bg-[#192920] shadow-2xs"
                className="w-full h-full object-cover"
                loading="eager"
              />
            ))}
          </div>
        </div>

        {/* Category Route Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-5 scrollbar-none">
          {productCategories.map((cat) => {
            const to = cat.id === 'all' ? '/shop' : `/collections/${cat.id}`;
            const isActive = activeCategory === cat.id;
            const count =
              cat.id === 'all'
                ? products.length
                : products.filter((p) => p.filterCategory === cat.id).length;

            return (
              <Link
                key={cat.id}
                to={to}
                className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-all ${
                  isActive
                    ? 'bg-forest text-cream shadow-xs font-semibold'
                    : 'bg-cream/60 hover:bg-cream text-dark/75 border border-forest/10'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full font-semibold ${
                    isActive ? 'bg-cream/20 text-cream' : 'bg-dark/5 text-muted'
                  }`}
                >
                  {count}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Faceted Filter, Inline Search & Baymard Sort Toolbar */}
        <div className="rounded-2xl bg-cream/45 border border-forest/10 p-3.5 sm:p-4 mb-5 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center justify-between lg:justify-start gap-3">
              <button
                type="button"
                onClick={() => setFiltersOpen((o) => !o)}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-xl bg-ivory border border-forest/15 px-3 py-2 text-xs font-semibold text-forest cursor-pointer"
              >
                <Filter size={14} />
                Filters {hasSubFilters ? '(Active)' : ''}
              </button>

              <span className="text-xs text-muted font-medium">
                Showing <strong className="text-dark">{filteredProducts.length}</strong>{' '}
                {filteredProducts.length === 1 ? 'product' : 'products'}
              </span>

              {hasSubFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline cursor-pointer"
                >
                  <RotateCcw size={12} />
                  Reset all
                </button>
              )}
            </div>

            <div
              className={`${
                filtersOpen ? 'flex' : 'hidden lg:flex'
              } flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5`}
            >
              <div className="relative flex items-center">
                <Search size={14} className="absolute left-3 text-muted pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter powder or dish..."
                  aria-label="Filter catalog by keyword"
                  className="w-full sm:w-56 rounded-xl border border-forest/15 bg-ivory pl-8 pr-7 py-2 text-xs font-medium text-dark focus:outline-none focus:border-forest"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search filter"
                    className="absolute right-2 text-muted hover:text-dark cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              <select
                aria-label="Filter by culinary use"
                value={culinaryUse}
                onChange={(e) => setCulinaryUse(e.target.value)}
                className="rounded-xl border border-forest/15 bg-ivory px-3 py-2 text-xs font-medium text-dark focus:outline-none focus:border-forest cursor-pointer"
              >
                {CULINARY_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by price range"
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
                className="rounded-xl border border-forest/15 bg-ivory px-3 py-2 text-xs font-medium text-dark focus:outline-none focus:border-forest cursor-pointer"
              >
                {PRICE_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-1.5 rounded-xl border border-forest/15 bg-ivory px-3 py-2">
                <SlidersHorizontal size={13} className="text-forest shrink-0" />
                <select
                  aria-label="Sort products"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-forest focus:outline-none cursor-pointer"
                >
                  <option value="popular">Sort: Best Sellers &amp; Rated</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="name-asc">Name: A to Z</option>
                </select>
              </div>
            </div>
          </div>

          {/* Removable Applied Filter Chips (Baymard Clarity Rule) */}
          {hasSubFilters && (
            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-forest/10 text-[11px]">
              <span className="text-muted font-medium">Active filters:</span>
              {cleanSearch && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 rounded-full bg-forest/10 text-forest px-2.5 py-0.5 font-semibold hover:bg-forest/20 cursor-pointer"
                >
                  Search: &ldquo;{cleanSearch}&rdquo;
                  <X size={11} />
                </button>
              )}
              {culinaryUse !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCulinaryUse('all')}
                  className="inline-flex items-center gap-1 rounded-full bg-forest/10 text-forest px-2.5 py-0.5 font-semibold hover:bg-forest/20 cursor-pointer"
                >
                  {CULINARY_FILTERS.find((f) => f.id === culinaryUse)?.label}
                  <X size={11} />
                </button>
              )}
              {priceRange !== 'all' && (
                <button
                  type="button"
                  onClick={() => setPriceRange('all')}
                  className="inline-flex items-center gap-1 rounded-full bg-forest/10 text-forest px-2.5 py-0.5 font-semibold hover:bg-forest/20 cursor-pointer"
                >
                  {PRICE_FILTERS.find((f) => f.id === priceRange)?.label}
                  <X size={11} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Product Grid or Empty State */}
        {isUnknownCategory ? (
          <div className="text-center py-16 rounded-3xl bg-cream/35 border border-cream">
            <h2 className="font-serif text-2xl font-bold text-dark">Unknown product collection</h2>
            <p className="text-sm text-muted mt-1.5">
              Choose Vegetable Powders, Indian Spices, Superfoods, or view our full range.
            </p>
            <Link
              to="/shop"
              className="mt-5 inline-flex items-center rounded-full bg-forest text-cream px-6 py-2.5 text-xs font-semibold hover:bg-forest-deep transition-colors"
            >
              Browse All Products
            </Link>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-16 rounded-3xl bg-cream/35 border border-cream">
            <h2 className="font-serif text-2xl font-bold text-dark">
              No products match those filters
            </h2>
            <p className="text-sm text-muted mt-1.5">
              Try clearing your search, culinary, or price filter to explore all options.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-5 rounded-full bg-forest text-cream px-6 py-2.5 text-xs font-semibold hover:bg-forest-deep transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {/* Bottom AOV Combo & HoReCa Gateway Strip */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-3xl bg-cream/60 border border-forest/10 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-leaf">
                Save 15% Extra
              </span>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-dark mt-1">
                Stock Your Kitchen with 3-Pack Trio Kits
              </h2>
              <p className="text-xs sm:text-sm text-muted mt-1.5">
                Pick from {comboBundles.length} curated sets combining three 200 g essentials—like Everyday Curry Trio ({formatInr(comboBundles[0].pricePaise)}).
              </p>
            </div>
            <Link
              to="/combos"
              className="mt-5 inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-forest hover:underline self-start"
            >
              Explore Trio Combos
              <ArrowRight size={14} />
            </Link>
          </div>

          <div className="rounded-3xl bg-forest text-cream p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
                <Building2 size={13} />
                <span>HoReCa &amp; Bulk Trade</span>
              </div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold mt-1">
                Need 5 kg–100 kg+ Commercial Packs?
              </h2>
              <p className="text-xs sm:text-sm text-cream/75 mt-1.5">
                Direct Bhiwandi dispatch, private labelling, and HSN-tagged GST invoicing for kitchens and food brands.
              </p>
            </div>
            <Link
              to="/wholesale"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-gold text-forest-deep hover:bg-cream px-5 py-2.5 text-xs font-bold transition-colors self-start"
            >
              Request Bulk Pricing
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
