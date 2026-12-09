import { ArrowRight, Sprout, Flame, Sparkles } from 'lucide-react';
import { useLenis } from 'lenis/react';
import { products, productCategories } from '../data/products';
import { formatInr } from '../lib/commerce/money';

const COLLECTION_META = {
  vegetable: {
    Icon: Sprout,
    badge: '5 Kitchen Staples',
    accentBg: 'bg-[#F3EFE2]',
    featuredImage: '/images/products/tomato-showcase.webp',
  },
  spice: {
    Icon: Flame,
    badge: '6 Essential Spices',
    accentBg: 'bg-[#F5ECE8]',
    featuredImage: '/images/products/kashmiri-chilli-showcase.webp',
  },
  superfood: {
    Icon: Sparkles,
    badge: '4 Wellness & Fruit Picks',
    accentBg: 'bg-[#ECF2E6]',
    featuredImage: '/images/products/dehydrated-fruits-mix-showcase.webp',
  },
};

export default function CategoryCollections({ activeCategory, onSelectCategory }) {
  const lenis = useLenis();
  const categories = productCategories.filter((c) => c.id !== 'all');

  const handleChooseCollection = (categoryId) => {
    onSelectCategory?.(categoryId);
    const el = document.querySelector('#products');
    if (el) {
      if (lenis) {
        lenis.scrollTo(el, { offset: -96, duration: 1.1 });
      } else {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <section
      id="collections"
      className="py-12 sm:py-16 md:py-20 bg-cream/45 border-b border-cream"
    >
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <span className="uppercase text-[11px] font-semibold tracking-[0.22em] text-leaf block mb-2">
              Curated Collections
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-dark tracking-tight">
              Shop by Natural Range
            </h2>
            <p className="text-sm sm:text-base text-muted mt-1 max-w-xl">
              Separate, purpose-crafted categories for everyday cooking, aromatic seasoning, and daily nutrition.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleChooseCollection('all')}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-forest hover:text-forest-deep underline underline-offset-4 self-start md:self-auto cursor-pointer"
          >
            View all {products.length} products
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {categories.map((cat) => {
            const meta = COLLECTION_META[cat.id];
            const Icon = meta.Icon;
            const catProducts = products.filter((p) => p.filterCategory === cat.id);
            const lowestPricePaise = Math.min(
              ...catProducts.map((p) => p.variants[0].pricePaise)
            );
            const isSelected = activeCategory === cat.id;

            return (
              <div
                key={cat.id}
                className={`group rounded-2xl overflow-hidden border transition-all duration-300 flex flex-col bg-ivory ${
                  isSelected
                    ? 'border-forest ring-2 ring-forest/15 shadow-md'
                    : 'border-forest/10 hover:border-forest/30 hover:shadow-lg'
                }`}
              >
                <div className={`relative h-48 sm:h-52 overflow-hidden ${meta.accentBg}`}>
                  <img
                    src={meta.featuredImage}
                    alt={`${cat.label} — Paradiese Sundry Crunchy`}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark/55 via-dark/10 to-transparent" />
                  <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-ivory/95 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold text-forest shadow-xs">
                    <Icon size={13} className="text-leaf" />
                    <span>{meta.badge}</span>
                  </div>
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between text-cream">
                    <h3 className="font-serif text-xl sm:text-2xl font-bold drop-shadow-xs">
                      {cat.label}
                    </h3>
                    <span className="text-[11px] font-semibold bg-forest/90 px-2.5 py-1 rounded-full">
                      From {formatInr(lowestPricePaise)}
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      {cat.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {catProducts.slice(0, 4).map((p) => (
                        <span
                          key={p.id}
                          className="text-[11px] px-2.5 py-0.5 rounded-full bg-cream/80 text-dark/80 border border-cream"
                        >
                          {p.name}
                        </span>
                      ))}
                      {catProducts.length > 4 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full text-forest font-semibold">
                          +{catProducts.length - 4} more
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleChooseCollection(cat.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-cream hover:bg-forest text-forest hover:text-cream py-2.5 px-4 text-xs sm:text-sm font-semibold transition-colors border border-forest/15 cursor-pointer"
                  >
                    <span>Explore {cat.label}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
