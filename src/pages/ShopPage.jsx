import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Filter, Package, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { productCategories, products } from '../data/products';
import ProductCard from '../components/ProductCard';

const CULINARY_FILTERS = [
  { id: 'all', label: 'All Uses' },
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

function matchesCulinary(product, useId) {
  if (useId === 'all') return true;
  const joined = product.applications.join(' ').toLowerCase();
  if (useId === 'soups') return joined.includes('soup') || joined.includes('broth');
  if (useId === 'curries') return joined.includes('curr') || joined.includes('dal') || joined.includes('sabzi');
  if (useId === 'snacks') return joined.includes('snack') || joined.includes('marinade') || joined.includes('rub');
  if (useId === 'smoothies') return joined.includes('smoothie') || joined.includes('tea') || joined.includes('drink');
  if (useId === 'baking') return joined.includes('baking') || joined.includes('baby') || joined.includes('roti');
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
  return product.rating * Math.log(product.reviewCount + 1);
}

export default function ShopPage() {
  const { category } = useParams();
  const activeCategory = category || 'all';

  const [filterState, setFilterState] = useState({
    category: activeCategory,
    culinaryUse: 'all',
    priceRange: 'all',
  });
  const culinaryUse = filterState.category === activeCategory ? filterState.culinaryUse : 'all';
  const priceRange = filterState.category === activeCategory ? filterState.priceRange : 'all';
  const setCulinaryUse = (next) =>
    setFilterState({ category: activeCategory, culinaryUse: next, priceRange });
  const setPriceRange = (next) =>
    setFilterState({ category: activeCategory, culinaryUse, priceRange: next });

  const [sortBy, setSortBy] = useState('popular');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const categoryMeta = useMemo(
    () => productCategories.find((c) => c.id === activeCategory),
    [activeCategory]
  );
  const isUnknownCategory = Boolean(category && !categoryMeta);
  const resolvedMeta = categoryMeta || productCategories[0];

  useEffect(() => {
    document.title = `${isUnknownCategory ? 'Collection Not Found' : resolvedMeta.label} | PARADIESE — Sundry Crunchy`;
    return () => {
      document.title = 'PARADIESE — Sundry Crunchy | Taste Never Ends';
    };
  }, [isUnknownCategory, resolvedMeta.label]);

  const filteredProducts = useMemo(() => {
    const base = products.filter((p) => {
      if (activeCategory !== 'all' && p.filterCategory !== activeCategory) return false;
      if (!matchesCulinary(p, culinaryUse)) return false;
      if (!matchesPrice(p, priceRange)) return false;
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
  }, [activeCategory, culinaryUse, priceRange, sortBy]);

  const hasSubFilters = culinaryUse !== 'all' || priceRange !== 'all';

  return (
    <section className="pt-28 sm:pt-32 lg:pt-36 pb-20 bg-ivory min-h-[75vh]">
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

        {/* Page Header Banner */}
        <div className="rounded-3xl bg-cream/65 border border-cream p-6 sm:p-8 lg:p-10 mb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
              <Sparkles size={14} />
              <span>100% Pure & Dehydrated</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-dark tracking-tight">
              {isUnknownCategory ? 'Collection Not Found' : resolvedMeta.label}
            </h1>
            <p className="text-sm sm:text-base text-muted mt-2 max-w-2xl">
              {isUnknownCategory
                ? `We couldn't find a category called "${activeCategory}". Browse all pantry powders below.`
                : resolvedMeta.description}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-forest/15 bg-ivory px-4 py-2 text-xs sm:text-sm text-dark/85 self-start lg:self-auto shadow-2xs shrink-0">
            <Package size={15} className="text-forest" />
            <span>
              Available in <strong className="text-forest">100 g • 200 g • 500 g • 1 kg</strong>
            </span>
          </div>
        </div>

        {/* Category Route Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 scrollbar-none">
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

        {/* Faceted Filter & Baymard Sort Toolbar */}
        <div className="rounded-2xl bg-cream/40 border border-cream p-3.5 sm:p-4 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center justify-between md:justify-start gap-3">
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              className="md:hidden inline-flex items-center gap-1.5 rounded-xl bg-ivory border border-forest/15 px-3 py-2 text-xs font-semibold text-forest cursor-pointer"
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
                onClick={() => {
                  setCulinaryUse('all');
                  setPriceRange('all');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline cursor-pointer"
              >
                <RotateCcw size={12} />
                Reset
              </button>
            )}
          </div>

          <div
            className={`${
              filtersOpen ? 'flex' : 'hidden md:flex'
            } flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5`}
          >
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
                <option value="popular">Sort: Best Sellers & Rated</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="name-asc">Name: A to Z</option>
              </select>
            </div>
          </div>
        </div>

        {/* Product Grid or Empty State */}
        {isUnknownCategory ? (
          <div className="text-center py-16 rounded-3xl bg-cream/35 border border-cream">
            <h2 className="font-serif text-2xl font-bold text-dark">
              Unknown product collection
            </h2>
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
              Try clearing your culinary or price filter to explore all options.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterState({
                  category: activeCategory,
                  culinaryUse: 'all',
                  priceRange: 'all',
                });
              }}
              className="mt-5 rounded-full bg-forest text-cream px-6 py-2.5 text-xs font-semibold hover:bg-forest-deep transition-colors cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
