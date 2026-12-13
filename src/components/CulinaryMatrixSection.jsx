import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, UtensilsCrossed } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductCard from './ProductCard';

const CULINARY_MODES = [
  {
    id: 'all',
    label: 'Top Bestsellers',
    pairingTip:
      'Start with Tomato, Onion, Kashmiri Chilli, and Moringa—our four highest-rated daily staples.',
    matchIds: ['tomato-powder', 'onion-powder', 'kashmiri-chilli-powder', 'moringa-powder'],
  },
  {
    id: 'gravies',
    label: 'Curries & Gravies',
    pairingTip:
      'Whisk 1 tbsp Tomato + 1 tsp Onion + ½ tsp Garlic powder for a lump-free restaurant base in 3 minutes.',
    matchIds: ['tomato-powder', 'onion-powder', 'garlic-powder', 'kashmiri-chilli-powder'],
  },
  {
    id: 'soups',
    label: 'Soups & Kids’ Meals',
    pairingTip:
      'Naturally sweet Carrot, Beetroot, and Raw Banana powders blend effortlessly into warm soups, rotis, and khichdi.',
    matchIds: ['carrot-powder', 'beetroot-powder', 'banana-powder', 'ginger-powder'],
  },
  {
    id: 'immunity',
    label: 'Smoothies & Teas',
    pairingTip:
      'Stir ½ tsp Moringa or Amla powder into warm water, buttermilk, or morning smoothies for zero-prep micronutrition.',
    matchIds: ['moringa-powder', 'amla-powder', 'dehydrated-fruits-mix', 'ginger-powder'],
  },
  {
    id: 'snacks',
    label: 'Marinades & Dry Rubs',
    pairingTip:
      'Combine Crushed Black Pepper, Coriander, Cumin, and Teja Chilli for bold tandoori marinades and popcorn seasonings.',
    matchIds: ['black-pepper-powder', 'dhaniya-powder', 'jeera-whole', 'red-chilli-powder'],
  },
];

export default function CulinaryMatrixSection() {
  const { products } = useStore();
  const [activeModeId, setActiveModeId] = useState('all');

  const activeMode = useMemo(
    () => CULINARY_MODES.find((m) => m.id === activeModeId) || CULINARY_MODES[0],
    [activeModeId]
  );

  const visibleProducts = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return activeMode.matchIds.map((id) => byId.get(id)).filter(Boolean);
  }, [activeMode, products]);

  return (
    <section
      id="cook-with-this"
      className="py-14 sm:py-20 bg-cream/35 border-b border-cream"
    >
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7 sm:mb-9">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
              <UtensilsCrossed size={14} />
              <span>Cook By Kitchen Use</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-dark tracking-tight">
              Pick the Right Powder for Tonight&apos;s Dish
            </h2>
            <p className="text-sm sm:text-base text-muted mt-1 max-w-2xl">
              Filter by what you&apos;re making, switch pack sizes inline (500 g ★ saves more per 100 g), and add straight to cart.
            </p>
          </div>

          <Link
            to="/shop"
            className="inline-flex items-center gap-2 rounded-full bg-forest hover:bg-forest-deep text-cream px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors self-start lg:self-auto shadow-xs shrink-0"
          >
            Browse Full Catalog ({products.length})
            <ArrowRight size={15} />
          </Link>
        </div>

        {/* Interactive Culinary Tab Switcher */}
        <div
          role="tablist"
          aria-label="Filter products by cooking use"
          className="flex items-center gap-2 overflow-x-auto pb-3 mb-5"
        >
          {CULINARY_MODES.map((mode) => {
            const active = mode.id === activeMode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveModeId(mode.id)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 border ${
                  active
                    ? 'bg-forest text-cream border-forest shadow-xs'
                    : 'bg-cream/65 text-dark/80 border-forest/12 hover:border-forest/35 hover:text-forest'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Contextual Kitchen Pairing Callout */}
        <div className="mb-6 rounded-2xl bg-cream/60 border border-forest/10 px-4 py-3 flex items-center justify-between gap-4 flex-wrap">
          <p className="text-xs sm:text-sm text-dark/90 flex items-center gap-2">
            <Sparkles size={15} className="text-gold shrink-0" />
            <span>
              <strong className="text-forest">Kitchen Tip:</strong> {activeMode.pairingTip}
            </span>
          </p>
          <Link
            to="/shop"
            className="text-xs font-semibold text-forest hover:underline inline-flex items-center gap-1 shrink-0"
          >
            Compare all weights
            <ArrowRight size={13} />
          </Link>
        </div>

        {/* 4-Column Responsive Product Grid (Balanced across mobile 2-col & desktop 4-col) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {visibleProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
