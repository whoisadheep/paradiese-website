import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PackagePlus, Check, Sparkles, ArrowRight } from 'lucide-react';
import { comboBundles } from '../data/products';
import { useCart } from '../context/cartStore';
import { formatInr } from '../lib/commerce/money';
import SmartImage from './SmartImage';

export default function ComboBundlesSection({ onOpenCart }) {
  const { addItem } = useCart();
  const [addedId, setAddedId] = useState(null);

  const handleAddCombo = (bundle) => {
    addItem({
      productId: bundle.id,
      sku: bundle.sku,
      name: bundle.name,
      variantLabel: bundle.variantLabel,
      quantity: 1,
      unitPricePaise: bundle.pricePaise,
      gstRatePercent: bundle.gstRatePercent,
      image: bundle.image,
    });
    setAddedId(bundle.id);
    setTimeout(() => setAddedId(null), 1600);
  };

  return (
    <section
      id="bundles"
      className="py-12 sm:py-16 md:py-20 bg-ivory border-b border-cream"
    >
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
              <Sparkles size={14} />
              <span>Value Pantry Bundles</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-dark tracking-tight">
              Curated 3-Pack Pantry Trios
            </h2>
            <p className="text-sm sm:text-base text-muted mt-1 max-w-2xl">
              Built for everyday Indian cooking and daily wellness — bundle three 200 g pouches together and save 15% extra.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-forest hover:text-forest-deep underline underline-offset-4 self-start md:self-auto cursor-pointer"
          >
            Open Cart Drawer
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {comboBundles.map((bundle) => {
            const isAdded = addedId === bundle.id;
            const savePaise = Math.max(0, bundle.mrpPaise - bundle.pricePaise);
            const savePct = Math.round((savePaise / bundle.mrpPaise) * 100);

            return (
              <div
                key={bundle.id}
                className="rounded-2xl bg-cream/45 border border-forest/12 hover:border-forest/30 hover:shadow-lg transition-all duration-300 flex flex-col overflow-hidden"
              >
                {/* Trio Image Collage Header */}
                <div className="p-4 bg-[#EFEAD9]/80 border-b border-cream relative">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="rounded-full bg-gold text-forest-deep px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider shadow-2xs">
                      {bundle.badge}
                    </span>
                    <span className="rounded-full bg-forest text-cream px-2.5 py-0.5 text-[10px] font-bold">
                      Save {savePct}% ({formatInr(savePaise)})
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {bundle.includedProducts.map((prod) => (
                      <Link
                        key={prod.id}
                        to={`/products/${prod.slug}`}
                        className="group bg-ivory rounded-xl overflow-hidden border border-cream shadow-2xs block"
                      >
                        <SmartImage
                          src={prod.image}
                          alt={prod.name}
                          containerClassName="w-full aspect-[4/3]"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                        <div className="px-1.5 py-1 text-[10px] font-semibold text-dark truncate text-center">
                          {prod.name}
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Bundle Details */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4 bg-ivory">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-leaf">
                      {bundle.variantLabel} Combo Box
                    </div>
                    <h3 className="font-serif text-xl font-bold text-dark mt-0.5">
                      {bundle.name}
                    </h3>
                    <p className="text-xs text-muted mt-1">{bundle.subtitle}</p>

                    <ul className="mt-3 space-y-1.5">
                      {bundle.highlights.map((item) => (
                        <li
                          key={item}
                          className="text-xs text-dark/80 flex items-center gap-2"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-leaf shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-cream space-y-3">
                    <div className="flex items-baseline justify-between">
                      <div className="flex items-baseline gap-2">
                        <span className="text-xl font-bold text-forest">
                          {formatInr(bundle.pricePaise)}
                        </span>
                        <span className="text-xs text-muted line-through">
                          {formatInr(bundle.mrpPaise)}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-muted">Incl. 5% GST</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddCombo(bundle)}
                      className={`w-full inline-flex items-center justify-center gap-2 rounded-full py-3 px-5 text-xs sm:text-sm font-semibold transition-all cursor-pointer shadow-xs ${
                        isAdded
                          ? 'bg-leaf text-white'
                          : 'bg-forest hover:bg-forest-deep text-cream'
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check size={16} strokeWidth={2.5} />
                          Combo Added to Cart
                        </>
                      ) : (
                        <>
                          <PackagePlus size={16} />
                          Add Trio Combo — {formatInr(bundle.pricePaise)}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
