import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Mail,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Quote,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { useLenis } from 'lenis/react';
import { brandInfo, comboBundles } from '../data/products';
import { useStore } from '../context/StoreContext';
import { useCart } from '../context/cartStore';
import { calculatePer100gPaise, formatInr } from '../lib/commerce/money';
import { indianPincodeSchema } from '../lib/commerce/schemas';
import { buildProductJsonLd, safeJsonLdStringify } from '../lib/commerce/seo';
import ProductCard from '../components/ProductCard';
import SmartImage from '../components/SmartImage';
import { usePageSeo } from '../hooks/usePageSeo';

function getEstimatedDeliveryRange() {
  const start = new Date();
  start.setDate(start.getDate() + 3);
  const end = new Date();
  end.setDate(end.getDate() + 5);
  const fmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  return `${fmt.format(start)} – ${fmt.format(end)}`;
}

export default function ProductDetailPage({ onOpenCart }) {
  const { slug } = useParams();
  return <ProductDetailContent key={slug} slug={slug} onOpenCart={onOpenCart} />;
}

function ProductDetailContent({ slug, onOpenCart }) {
  const lenis = useLenis();
  const { addItem } = useCart();
  const { products, settings } = useStore();
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;
  const supportEmail = settings.supportEmail || brandInfo.email;
  const freeThreshold =
    settings.freeShippingThresholdPaise ?? brandInfo.freeShippingThresholdPaise;

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug) || null,
    [slug, products]
  );

  const [selectedSize, setSelectedSize] = useState('500 g');
  const [quantity, setQuantity] = useState(1);
  const [activeImageMode, setActiveImageMode] = useState('poster');
  const [added, setAdded] = useState(false);
  const [pincode, setPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState(null);

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [slug, lenis]);

  usePageSeo({
    title: product
      ? `${product.name} | PARADIESE — Sundry Crunchy`
      : 'Product Not Found | PARADIESE — Sundry Crunchy',
    description: product
      ? `${product.tagline}. ${product.description}`.slice(0, 158)
      : 'Explore dehydrated vegetable, spice, and superfood powders from Paradiese Sundry Crunchy.',
    path: product ? `/products/${product.slug}` : '/shop',
    image: product?.posterImage || product?.image,
    noindex: !product,
  });

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter(
      (p) => p.id !== product.id && p.filterCategory === product.filterCategory
    );
    const others = products.filter(
      (p) => p.id !== product.id && p.filterCategory !== product.filterCategory
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [product, products]);

  const matchingBundle = useMemo(() => {
    if (!product) return null;
    return (
      comboBundles.find((b) => b.includedProducts.some((inc) => inc.id === product.id)) || null
    );
  }, [product]);

  if (!product) {
    return (
      <section className="pt-36 pb-24 px-4 text-center max-w-2xl mx-auto">
        <h1 className="font-serif text-3xl font-bold text-dark">Product not found</h1>
        <p className="text-muted text-sm mt-2">
          The product you are looking for may have moved. Browse all {products.length} pantry essentials below.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest text-cream px-6 py-3 text-sm font-semibold hover:bg-forest-deep transition-colors"
        >
          <ArrowLeft size={16} />
          Browse All Products
        </Link>
      </section>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.weightLabel === selectedSize) || product.variants[0];

  const discountPct = Math.round(
    ((activeVariant.mrpPaise - activeVariant.pricePaise) / activeVariant.mrpPaise) * 100
  );
  const savePaise = activeVariant.mrpPaise - activeVariant.pricePaise;
  const per100gPaise = calculatePer100gPaise(
    activeVariant.pricePaise,
    activeVariant.weightGrams
  );

  const jsonLdPayload = safeJsonLdStringify(buildProductJsonLd(product, brandInfo));
  const deliveryWindow = getEstimatedDeliveryRange();

  const isOutOfStock = activeVariant?.inStock === false;

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem({
      productId: product.id,
      sku: activeVariant.sku,
      name: product.name,
      variantLabel: activeVariant.weightLabel,
      quantity,
      unitPricePaise: activeVariant.pricePaise,
      gstRatePercent: product.gstRatePercent,
      image: product.image,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const handleCheckPin = (e) => {
    e.preventDefault();
    const check = indianPincodeSchema.safeParse(pincode);
    if (!check.success) {
      setPincodeResult({ ok: false, text: check.error.issues[0]?.message });
      return;
    }
    setPincodeResult({
      ok: true,
      text: `Delivers to ${check.data} by ${deliveryWindow} (Dispatched from Bhiwandi Hub).`,
    });
  };

  const whatsappUrl = `https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(
    `Hello Paradiese, I would like to enquire about ${product.name} (${selectedSize} — SKU ${activeVariant.sku}, Qty ${quantity}).`
  )}`;

  const mailUrl = `mailto:${supportEmail}?subject=${encodeURIComponent(
    `Enquiry for ${product.name} (${selectedSize})`
  )}`;

  const displayImage =
    activeImageMode === 'poster' ? product.posterImage || product.image : product.image;

  return (
    <article className="pt-26 sm:pt-32 lg:pt-36 pb-28 md:pb-20 bg-ivory">
      {/* Structured JSON-LD Product Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdPayload }}
      />

      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs text-muted mb-6"
        >
          <Link to="/" className="hover:text-forest font-medium inline-flex items-center gap-1">
            <ArrowLeft size={13} />
            Home
          </Link>
          <span>/</span>
          <Link to={`/collections/${product.filterCategory}`} className="hover:text-forest">
            {product.category}
          </Link>
          <span>/</span>
          <span className="text-dark font-semibold">{product.name}</span>
        </nav>

        {/* Main 2-Column Editorial PDP */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Interactive Studio Gallery + Quick Spec Ledger */}
          <div className="lg:col-span-5 lg:sticky lg:top-32 space-y-4">
            <div className="group relative rounded-3xl bg-[#EFEAD9]/65 dark:bg-[#192920] border border-forest/10 p-5 sm:p-7 flex items-center justify-center overflow-hidden shadow-xs">
              <SmartImage
                src={displayImage}
                alt={`${product.name} — Paradiese Sundry Crunchy`}
                containerClassName="w-full aspect-square max-h-[460px] rounded-2xl"
                className="w-full h-full object-contain rounded-2xl drop-shadow-md transition-transform duration-500 ease-out group-hover:scale-[1.02]"
              />
              {product.badge && (
                <span className="absolute top-4 left-4 rounded-full bg-gold text-forest-deep px-3 py-1 text-xs font-bold shadow-xs">
                  {product.badge}
                </span>
              )}
              <span
                title="100% Vegetarian"
                className="absolute top-4 right-4 w-6 h-6 rounded border-2 border-[#1B7A3E] bg-white flex items-center justify-center"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-[#1B7A3E]" />
              </span>
            </div>

            {/* Gallery View Switcher */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveImageMode('poster')}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  activeImageMode === 'poster'
                    ? 'border-forest bg-cream/75 shadow-2xs'
                    : 'border-cream bg-ivory hover:bg-cream/40'
                }`}
              >
                <img
                  src={product.posterImage || product.image}
                  alt="Full pouch packaging view"
                  className="w-11 h-11 rounded-lg object-contain bg-cream shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-dark truncate">Full Pouch View</div>
                  <div className="text-[10px] text-muted truncate">Front &amp; Pack Specs</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveImageMode('showcase')}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  activeImageMode === 'showcase'
                    ? 'border-forest bg-cream/75 shadow-2xs'
                    : 'border-cream bg-ivory hover:bg-cream/40'
                }`}
              >
                <img
                  src={product.image}
                  alt="Raw ingredient & powder showcase"
                  className="w-11 h-11 rounded-lg object-cover bg-cream shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-dark truncate">Texture &amp; Bowl</div>
                  <div className="text-[10px] text-muted truncate">Natural Colour</div>
                </div>
              </button>
            </div>

            {/* Legal Metrology Quick Spec Strip */}
            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              <div className="rounded-xl bg-cream/55 border border-forest/10 p-3">
                <ShieldCheck size={14} className="text-leaf mb-1" />
                <div className="font-semibold text-dark">FSSAI Verified</div>
                <div className="text-muted">Lic {brandInfo.compliance.fssaiLicenseNumber}</div>
              </div>
              <div className="rounded-xl bg-cream/55 border border-forest/10 p-3">
                <Package size={14} className="text-leaf mb-1" />
                <div className="font-semibold text-dark">
                  {product.shelfLifeMonths} Months Shelf Life
                </div>
                <div className="text-muted">HSN {product.hsnCode} • Origin India</div>
              </div>
            </div>
          </div>

          {/* Right Column: Pack Anchoring, Scannable Ingredients, PIN Dates & Actions */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={`/collections/${product.filterCategory}`}
                className="text-xs uppercase font-semibold tracking-[0.2em] text-leaf hover:underline"
              >
                {product.category}
              </Link>
              <span className="text-muted text-xs">•</span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-dark">
                <Star size={14} className="fill-gold text-gold" />
                {(product.rating ?? 5.0).toFixed(1)}
                <span className="text-muted font-normal">
                  ({product.reviewCount ?? 0} verified reviews)
                </span>
              </span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-dark mt-2 tracking-tight">
              {product.name}
            </h1>

            {product.sensoryNote && (
              <p className="text-sm sm:text-base font-medium text-forest mt-1.5">
                {product.sensoryNote}
              </p>
            )}

            {/* Price Anchor Card */}
            <div className="mt-5 rounded-2xl bg-cream/65 border border-forest/12 p-4 sm:p-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl sm:text-4xl font-bold text-forest">
                {formatInr(activeVariant.pricePaise)}
              </span>
              <span className="text-sm sm:text-base text-muted line-through">
                MRP {formatInr(activeVariant.mrpPaise)}
              </span>
              <span className="rounded-full bg-leaf/15 text-forest px-3 py-0.5 text-xs font-bold">
                Save {discountPct}% ({formatInr(savePaise)})
              </span>
              <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-2.5 mt-1.5 border-t border-forest/10 text-xs text-muted">
                <span>
                  Effective rate:{' '}
                  <strong className="text-dark">{formatInr(per100gPaise)} / 100 g</strong>
                </span>
                <span>
                  Incl. {product.gstRatePercent}% GST • SKU: <strong>{activeVariant.sku}</strong>
                </span>
              </div>
            </div>

            <p className="text-muted text-sm sm:text-base mt-5 leading-relaxed">
              {product.description}
            </p>

            {/* 4-Tier Pack Selector with Unit Math & "Best Value" Highlight */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-dark flex items-center gap-1.5">
                  <Package size={15} className="text-forest" />
                  Select Pack Size
                </span>
                <span className="text-[11px] text-leaf font-semibold">
                  Larger packs save up to 20% per 100 g
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                {product.variants.map((variant) => {
                  const isSelected = selectedSize === variant.weightLabel;
                  const unit100g = calculatePer100gPaise(variant.pricePaise, variant.weightGrams);

                  return (
                    <button
                      key={variant.sku}
                      type="button"
                      onClick={() => setSelectedSize(variant.weightLabel)}
                      className={`relative p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-forest text-cream border-forest shadow-md ring-2 ring-gold/40'
                          : variant.isBestValue
                            ? 'bg-cream/85 text-dark border-gold hover:border-forest'
                            : 'bg-cream/50 text-dark border-cream hover:bg-cream'
                      }`}
                    >
                      {variant.isBestValue && (
                        <span className="absolute -top-2.5 left-3 rounded-full bg-gold text-forest-deep px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider shadow-2xs">
                          Best Value
                        </span>
                      )}
                      <div className="text-sm font-bold">{variant.weightLabel}</div>
                      <div
                        className={`text-sm font-bold mt-0.5 ${
                          isSelected ? 'text-gold' : 'text-forest'
                        }`}
                      >
                        {formatInr(variant.pricePaise)}
                      </div>
                      <div
                        className={`text-[10px] mt-0.5 ${
                          isSelected ? 'text-cream/80' : 'text-muted'
                        }`}
                      >
                        {formatInr(unit100g)} / 100 g
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity + Primary CTA */}
            <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="inline-flex items-center justify-between sm:justify-center rounded-full border border-forest/20 bg-cream/60 px-2 py-1.5">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease pack quantity"
                  className="w-9 h-9 rounded-full hover:bg-ivory flex items-center justify-center text-forest cursor-pointer"
                >
                  <Minus size={15} />
                </button>
                <span className="px-4 text-sm font-bold text-dark">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  aria-label="Increase pack quantity"
                  className="w-9 h-9 rounded-full hover:bg-ivory flex items-center justify-center text-forest cursor-pointer"
                >
                  <Plus size={15} />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-7 text-sm sm:text-base font-semibold transition-all shadow-sm ${
                  isOutOfStock
                    ? 'bg-cream text-muted border border-forest/15 cursor-not-allowed'
                    : added
                      ? 'bg-leaf text-white cursor-pointer'
                      : 'bg-forest hover:bg-forest-deep text-cream cursor-pointer'
                }`}
              >
                {isOutOfStock ? (
                  <>Currently Out of Stock ({selectedSize})</>
                ) : added ? (
                  <>
                    <Check size={18} strokeWidth={2.5} />
                    Added {quantity} × {selectedSize} to Cart
                  </>
                ) : (
                  <>
                    <ShoppingBag size={18} />
                    Add to Cart — {formatInr(activeVariant.pricePaise * quantity)}
                  </>
                )}
              </button>

              {onOpenCart && (
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="rounded-full px-5 py-3.5 text-sm font-semibold bg-cream hover:bg-forest/10 text-forest border border-forest/15 transition-colors cursor-pointer"
                >
                  View Cart
                </button>
              )}
            </div>

            {/* Bundle Nudge Banner when part of a curated Trio */}
            {matchingBundle && (
              <Link
                to="/combos"
                className="mt-4 rounded-2xl bg-gold/15 border border-gold/40 px-4 py-3 flex items-center justify-between gap-3 hover:bg-gold/25 transition-colors"
              >
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-forest block">
                    Included in Trio Saver Kit
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-dark truncate block">
                    Get {matchingBundle.name} (3 × 200 g) for {formatInr(matchingBundle.pricePaise)}
                  </span>
                </div>
                <ArrowRight size={16} className="text-forest shrink-0" />
              </Link>
            )}

            {/* Baymard Dated Fulfillment & Inline PIN Serviceability */}
            <div className="mt-5 rounded-2xl bg-cream/45 border border-forest/10 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-dark">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Truck size={15} className="text-forest" />
                  Estimated arrival: <strong className="text-forest">{deliveryWindow}</strong>
                </span>
                <span className="text-[11px] text-muted">
                  Free delivery above {formatInr(freeThreshold)}
                </span>
              </div>

              <form onSubmit={handleCheckPin} className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => {
                    setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (pincodeResult) setPincodeResult(null);
                  }}
                  placeholder="Enter 6-digit PIN (e.g. 421302)"
                  aria-label="Delivery PIN code"
                  className="min-w-0 flex-1 rounded-xl border border-forest/15 bg-ivory px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-forest text-cream px-4 py-2 text-xs font-semibold hover:bg-forest-deep transition-colors cursor-pointer"
                >
                  Check PIN
                </button>
              </form>
              {pincodeResult && (
                <p
                  className={`text-xs flex items-center gap-1.5 ${
                    pincodeResult.ok ? 'text-forest font-medium' : 'text-red-600'
                  }`}
                >
                  {pincodeResult.ok && <CheckCircle2 size={14} className="shrink-0" />}
                  <span>{pincodeResult.text}</span>
                </p>
              )}
            </div>

            {/* Scannable Ingredients, Storage & Culinary Uses (Never Hidden Behind Tabs — Baymard Food PDP Rule) */}
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-cream pt-6">
              <div className="rounded-2xl bg-cream/45 border border-cream p-5 space-y-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                  <Sparkles size={14} className="text-leaf" />
                  Ingredients &amp; Purity
                </div>
                <p className="text-xs sm:text-sm text-dark leading-relaxed font-medium">
                  {product.ingredients}
                </p>
                <div className="text-xs text-muted border-t border-forest/10 pt-2.5 leading-relaxed">
                  <strong className="text-dark">Storage:</strong> {product.storage}
                </div>
              </div>

              <div className="rounded-2xl bg-cream/45 border border-cream p-5 space-y-3">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                  <UtensilsCrossed size={14} className="text-leaf" />
                  How to Use in the Kitchen
                </div>
                <div className="flex flex-wrap gap-2">
                  {(product.applications || []).map((app) => (
                    <span
                      key={app}
                      className="rounded-full bg-ivory px-3 py-1 text-xs font-semibold text-forest border border-forest/15"
                    >
                      {app}
                    </span>
                  ))}
                </div>
                <div className="text-[11px] text-muted border-t border-forest/10 pt-2.5">
                  Packed by {brandInfo.name} {brandInfo.subname}, Bhiwandi (Thane) – 421302.
                </div>
              </div>
            </div>

            {/* Direct B2B / Bulk Enquiry Row */}
            <div className="mt-5 pt-4 border-t border-cream flex flex-wrap gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#20BA5A] text-white px-5 py-2.5 text-xs font-semibold transition-colors"
              >
                <MessageCircle size={15} />
                Bulk / WhatsApp Enquiry
              </a>
              <a
                href={mailUrl}
                className="inline-flex items-center gap-2 rounded-full bg-cream hover:bg-forest hover:text-cream text-forest border border-forest/15 px-5 py-2.5 text-xs font-semibold transition-colors"
              >
                <Mail size={15} />
                Email Spec Sheet
              </a>
            </div>
          </div>
        </div>

        {/* Dedicated Verified Buyer Reviews Grid */}
        {product.reviews && product.reviews.length > 0 && (
          <div className="mt-14 pt-12 border-t border-cream">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-leaf block mb-1">
                  Kitchen Tested Reviews
                </span>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold text-dark">
                  What Home Cooks &amp; Chefs Say About {product.name}
                </h2>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-cream px-4 py-2 text-xs font-bold text-forest self-start">
                <Star size={14} className="fill-gold text-gold" />
                {product.rating.toFixed(1)} Average ({product.reviewCount} ratings)
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {product.reviews.map((rev) => (
                <div
                  key={`${rev.author}-${rev.city}`}
                  className="rounded-2xl bg-cream/45 border border-forest/10 p-6 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-0.5 text-gold">
                        {[...Array(rev.rating)].map((_, idx) => (
                          <Star key={idx} size={13} className="fill-gold text-gold" />
                        ))}
                      </span>
                      <span className="rounded-full bg-ivory px-2.5 py-0.5 text-[10px] font-semibold text-forest border border-forest/10">
                        {rev.useCase}
                      </span>
                    </div>
                    <Quote size={16} className="text-gold/60 mb-1.5" aria-hidden="true" />
                    <p className="text-sm text-dark/90 leading-relaxed">&ldquo;{rev.comment}&rdquo;</p>
                  </div>
                  <div className="text-xs text-muted pt-3 border-t border-forest/10">
                    <strong className="text-dark">{rev.author}</strong> • {rev.city} • Verified Buyer
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Related Pantry Picks */}
        <div className="mt-14 pt-12 border-t border-cream">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-dark">
              Pairs Well With
            </h2>
            <Link
              to="/shop"
              className="text-xs sm:text-sm font-semibold text-forest underline underline-offset-4"
            >
              Browse all {products.length} products →
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </div>
      </div>

      {/* ── Sticky Mobile Bottom Thumb-Zone ATC Bar ── */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-ivory/95 backdrop-blur-md border-t border-forest/15 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-muted truncate">
            {product.name} ({selectedSize})
          </div>
          <div className="text-base font-bold text-forest">
            {formatInr(activeVariant.pricePaise * quantity)}
          </div>
        </div>
        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAddToCart}
          className={`flex-1 max-w-[200px] inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 px-4 text-xs font-semibold shadow-sm ${
            isOutOfStock
              ? 'bg-cream text-muted border border-forest/15 cursor-not-allowed'
              : added
                ? 'bg-leaf text-white cursor-pointer'
                : 'bg-forest text-cream cursor-pointer'
          }`}
        >
          {isOutOfStock ? (
            'Out of Stock'
          ) : (
            <>
              {added ? <Check size={15} /> : <ShoppingBag size={15} />}
              {added ? 'Added!' : 'Add to Cart'}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
