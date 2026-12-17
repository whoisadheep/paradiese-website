import { ArrowRight, Sprout, Flame, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { productCategories } from '../data/products';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/commerce/money';
import SmartImage from './SmartImage';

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

export default function CategoryCollections() {
  const { products } = useStore();
  const categories = productCategories.filter((c) => c.id !== 'all');

  return (
    <section
      id="collections"
      className="py-12 sm:py-16 md:py-20 bg-ivory border-b border-cream"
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
              Explore dedicated category storefronts crafted for everyday cooking, aromatic seasoning, and daily wellness.
            </p>
          </div>

          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-forest hover:text-forest-deep underline underline-offset-4 self-start md:self-auto"
          >
            View all {products.length} products
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {categories.map((cat) => {
            const meta = COLLECTION_META[cat.id];
            const Icon = meta.Icon;
            const catProducts = products.filter((p) => p.filterCategory === cat.id);
            const priced = catProducts.filter((p) => p.variants?.[0]?.pricePaise > 0);
            const lowestPricePaise = priced.length
              ? Math.min(...priced.map((p) => p.variants[0].pricePaise))
              : 0;

            return (
              <div
                key={cat.id}
                className="group rounded-2xl overflow-hidden border border-forest/10 hover:border-forest/30 hover:shadow-lg transition-all duration-300 flex flex-col bg-ivory"
              >
                <Link to={`/collections/${cat.id}`} className={`relative h-48 sm:h-52 overflow-hidden block ${meta.accentBg}`}>
                  <SmartImage
                    src={meta.featuredImage}
                    alt={`${cat.label} — Paradiese Sundry Crunchy`}
                    containerClassName="w-full h-full"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-dark/85 via-dark/25 to-transparent" />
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
                </Link>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      {cat.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {catProducts.slice(0, 4).map((p) => (
                        <Link
                          key={p.id}
                          to={`/products/${p.slug}`}
                          className="text-[11px] px-2.5 py-0.5 rounded-full bg-cream/80 hover:bg-forest/10 text-dark/80 border border-cream transition-colors"
                        >
                          {p.name}
                        </Link>
                      ))}
                      {catProducts.length > 4 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full text-forest font-semibold">
                          +{catProducts.length - 4} more
                        </span>
                      )}
                    </div>
                  </div>

                  <Link
                    to={`/collections/${cat.id}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-cream hover:bg-forest text-forest hover:text-cream py-2.5 px-4 text-xs sm:text-sm font-semibold transition-colors border border-forest/15"
                  >
                    <span>Explore {cat.label}</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
