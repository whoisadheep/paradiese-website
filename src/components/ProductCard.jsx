import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Check, Star, ArrowUpRight } from 'lucide-react';
import { useCart } from '../context/cartStore';
import { formatInr, calculatePer100gPaise } from '../lib/commerce/money';
import SmartImage from './SmartImage';

export default function ProductCard({ product }) {
  const { addItem } = useCart();
  const [selectedSize, setSelectedSize] = useState('100 g');
  const [justAdded, setJustAdded] = useState(false);

  const activeVariant =
    product.variants.find((v) => v.weightLabel === selectedSize) || product.variants[0];

  const discountPct =
    activeVariant?.mrpPaise && activeVariant?.pricePaise
      ? Math.round(
          ((activeVariant.mrpPaise - activeVariant.pricePaise) / activeVariant.mrpPaise) * 100
        )
      : 0;

  const per100gPaise = calculatePer100gPaise(
    activeVariant.pricePaise,
    activeVariant.weightGrams
  );

  const isOutOfStock = activeVariant?.inStock === false;

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;
    addItem({
      productId: product.id,
      sku: activeVariant.sku,
      name: product.name,
      variantLabel: activeVariant.weightLabel,
      quantity: 1,
      unitPricePaise: activeVariant.pricePaise,
      gstRatePercent: product.gstRatePercent,
      image: product.image,
    });
    setJustAdded(true);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const handleSizeSwitch = (e, sizeLabel) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedSize(sizeLabel);
  };

  return (
    <Link
      to={`/products/${product.slug}`}
      className="product-card group bg-ivory rounded-2xl border border-cream/90 shadow-2xs hover:shadow-lg overflow-hidden flex flex-col h-full focus:outline-none focus:ring-2 focus:ring-forest focus:ring-offset-1 transition-all duration-300"
      aria-label={`View ${product.name} details and nutrition`}
    >
      {/* ── Unified Studio Showcase Frame with Hover Cross-Preview ── */}
      <div className="overflow-hidden bg-[#EFEAD9] dark:bg-[#192920] relative">
        <SmartImage
          src={product.image}
          alt={`Paradiese ${product.name} packaging and natural ingredients`}
          containerClassName="aspect-[4/3] w-full"
          className="product-image h-full w-full object-cover transform transition-transform duration-500 ease-out group-hover:scale-105"
          loading="lazy"
          width={560}
          height={390}
        />

        {/* Social Proof / Hierarchy Badges (Von Restorff Effect) */}
        {discountPct > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-forest text-cream px-2.5 py-0.5 text-[10px] font-bold shadow-xs pointer-events-none">
            Save {discountPct}%
          </span>
        )}

        {product.badge && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-gold text-forest-deep px-2.5 py-0.5 text-[10px] font-bold shadow-xs pointer-events-none">
            {product.badge}
          </span>
        )}
      </div>

      {/* ── Card Details, Unit Anchoring & Mini Pack Switcher ── */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between bg-ivory">
        <div>
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.12em] text-leaf truncate">
              {product.category}
            </span>
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-dark/80 shrink-0">
              <Star size={11} className="fill-gold text-gold" />
              {(product.rating ?? 5.0).toFixed(1)}
            </span>
          </div>

          <h3 className="mt-1 font-serif text-sm sm:text-base lg:text-[17px] font-bold text-dark group-hover:text-forest transition-colors leading-snug line-clamp-1 flex items-center justify-between gap-1">
            <span className="truncate">{product.name}</span>
            <ArrowUpRight
              size={14}
              className="text-muted/40 group-hover:text-forest shrink-0 transition-colors"
            />
          </h3>

          {/* Sensory 1-liner */}
          {product.sensoryNote && (
            <p className="mt-1 text-[11px] text-muted line-clamp-2 leading-snug">
              {product.sensoryNote}
            </p>
          )}

          {/* Inline 100g vs 500g Anchoring Toggle */}
          <div className="mt-2.5 inline-flex items-center gap-1 rounded-full bg-cream/70 p-0.5 border border-forest/10">
            {['100 g', '500 g'].map((sizeOpt) => {
              const active = selectedSize === sizeOpt;
              return (
                <button
                  key={sizeOpt}
                  type="button"
                  onClick={(e) => handleSizeSwitch(e, sizeOpt)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-forest text-cream shadow-2xs'
                      : 'text-dark/70 hover:text-forest'
                  }`}
                >
                  {sizeOpt}
                  {sizeOpt === '500 g' ? ' ★' : ''}
                </button>
              );
            })}
          </div>

          {/* Price + MRP + Unit Cost */}
          <div className="mt-2 flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5">
            <span className="text-sm sm:text-base font-bold text-forest">
              {formatInr(activeVariant.pricePaise)}
            </span>
            <span className="text-[11px] text-muted line-through">
              {formatInr(activeVariant.mrpPaise)}
            </span>
            <span className="text-[10px] font-medium text-leaf ml-auto">
              {formatInr(per100gPaise)}/100g
            </span>
          </div>
        </div>

        {/* Quick Add CTA */}
        <div className="mt-3 pt-2.5 border-t border-cream/80">
          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleQuickAdd}
            className={`w-full inline-flex items-center justify-center gap-1.5 rounded-full py-2 px-3 text-[11px] sm:text-xs font-semibold transition-all ${
              isOutOfStock
                ? 'bg-cream/60 text-muted border border-forest/10 cursor-not-allowed'
                : justAdded
                  ? 'bg-leaf text-white cursor-pointer'
                  : 'bg-cream/90 hover:bg-forest text-forest hover:text-cream border border-forest/15 cursor-pointer'
            }`}
          >
            {isOutOfStock ? (
              <>Out of Stock ({activeVariant.weightLabel})</>
            ) : justAdded ? (
              <>
                <Check size={13} strokeWidth={2.5} />
                Added {activeVariant.weightLabel}
              </>
            ) : (
              <>
                <ShoppingBag size={13} strokeWidth={2} />
                Add {activeVariant.weightLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </Link>
  );
}
