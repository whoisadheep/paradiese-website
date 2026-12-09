import { useState } from 'react';
import { ShoppingBag, Check } from 'lucide-react';
import { useCart } from '../context/cartStore';
import { formatInr } from '../lib/commerce/money';

export default function ProductCard({ product, onSelect }) {
  const { addItem } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const baseVariant = product.variants[0];
  const discountPct =
    baseVariant?.mrpPaise && baseVariant?.pricePaise
      ? Math.round(((baseVariant.mrpPaise - baseVariant.pricePaise) / baseVariant.mrpPaise) * 100)
      : 0;

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(product);
    }
  };

  const handleQuickAdd = (e) => {
    e.stopPropagation();
    addItem({
      productId: product.id,
      sku: baseVariant.sku,
      name: product.name,
      variantLabel: baseVariant.weightLabel,
      quantity: 1,
      unitPricePaise: baseVariant.pricePaise,
      gstRatePercent: product.gstRatePercent,
      image: product.image,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <div
      className="product-card group bg-ivory rounded-xl border border-cream/90 shadow-2xs hover:shadow-md cursor-pointer overflow-hidden flex flex-col h-full focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-1 transition-all duration-300"
      role="button"
      tabIndex={0}
      onClick={() => onSelect(product)}
      onKeyDown={handleKeyDown}
      aria-label={`View details for ${product.name}`}
    >
      {/* ── Product Photographic Showcase Area ── */}
      <div className="overflow-hidden bg-[#EFEAD9] relative">
        <div className="aspect-[4/3] overflow-hidden">
          <img
            src={product.image}
            alt={`Paradiese ${product.name} packaging and natural ingredients`}
            className="product-image h-full w-full object-cover transform transition-transform duration-500 ease-out group-hover:scale-105"
            loading="lazy"
            width={560}
            height={390}
          />
        </div>
        {discountPct > 0 && (
          <span className="absolute top-2 left-2 rounded-full bg-forest text-cream px-2 py-0.5 text-[10px] font-bold shadow-xs">
            Save {discountPct}%
          </span>
        )}
      </div>

      {/* ── Content Area with Sample MRP & Quick Add ── */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between bg-ivory">
        <div>
          <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] sm:tracking-[0.14em] text-leaf">
            {product.category}
          </span>
          <h3 className="mt-0.5 sm:mt-1 font-serif text-sm sm:text-base lg:text-lg font-bold text-dark group-hover:text-forest transition-colors leading-snug line-clamp-2">
            {product.name}
          </h3>

          {/* Sample MRP & Selling Price */}
          <div className="mt-1.5 flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
            <span className="text-sm sm:text-base font-bold text-forest">
              {formatInr(baseVariant.pricePaise)}
            </span>
            <span className="text-[11px] text-muted line-through">
              {formatInr(baseVariant.mrpPaise)}
            </span>
            <span className="text-[10px] font-medium text-muted">
              / {baseVariant.weightLabel}
            </span>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-cream/80 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleQuickAdd}
            className={`w-full inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 px-3 text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
              justAdded
                ? 'bg-leaf text-white'
                : 'bg-cream/85 hover:bg-forest text-forest hover:text-cream border border-forest/15'
            }`}
          >
            {justAdded ? (
              <>
                <Check size={13} strokeWidth={2.5} />
                Added to Cart
              </>
            ) : (
              <>
                <ShoppingBag size={13} strokeWidth={2} />
                Add {baseVariant.weightLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
