import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Mail,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useLenis } from 'lenis/react';
import { brandInfo, products } from '../data/products';
import { useCart } from '../context/cartStore';
import { calculatePer100gPaise, formatInr } from '../lib/commerce/money';
import { indianPincodeSchema } from '../lib/commerce/schemas';
import { buildProductJsonLd, safeJsonLdStringify } from '../lib/commerce/seo';
import ProductCard from '../components/ProductCard';

export default function ProductDetailPage({ onOpenCart }) {
  const { slug } = useParams();
  return <ProductDetailContent key={slug} slug={slug} onOpenCart={onOpenCart} />;
}

function ProductDetailContent({ slug, onOpenCart }) {
  const lenis = useLenis();
  const { addItem } = useCart();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug) || null,
    [slug]
  );

  const [selectedSize, setSelectedSize] = useState('500 g');
  const [quantity, setQuantity] = useState(1);
  const [activeImageMode, setActiveImageMode] = useState('poster');
  const [activeTab, setActiveTab] = useState('ingredients');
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

  useEffect(() => {
    if (!product) return undefined;
    const prevTitle = document.title;
    document.title = `${product.name} | PARADIESE — Sundry Crunchy`;
    return () => {
      document.title = prevTitle;
    };
  }, [product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const sameCategory = products.filter(
      (p) => p.id !== product.id && p.filterCategory === product.filterCategory
    );
    const others = products.filter(
      (p) => p.id !== product.id && p.filterCategory !== product.filterCategory
    );
    return [...sameCategory, ...others].slice(0, 4);
  }, [product]);

  if (!product) {
    return (
      <section className="pt-36 pb-24 px-4 text-center max-w-2xl mx-auto">
        <h1 className="font-serif text-3xl font-bold text-dark">Product not found</h1>
        <p className="text-muted text-sm mt-2">
          The product you are looking for may have moved. Browse all 15 pantry essentials below.
        </p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest text-cream px-6 py-3 text-sm font-semibold hover:bg-forest-deep transition-colors"
        >
          <ArrowLeft size={16} />
          Back to Storefront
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

  const handleAddToCart = () => {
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
      text: `Delivers to ${check.data} in 3–5 business days from our Bhiwandi hub.`,
    });
  };

  const whatsappUrl = `https://wa.me/${brandInfo.whatsapp}?text=${encodeURIComponent(
    `Hello Paradiese, I would like to enquire about ${product.name} (${selectedSize} — SKU ${activeVariant.sku}, Qty ${quantity}).`
  )}`;

  const mailUrl = `mailto:${brandInfo.email}?subject=${encodeURIComponent(
    `Enquiry for ${product.name} (${selectedSize})`
  )}`;

  const displayImage =
    activeImageMode === 'poster' ? product.posterImage || product.image : product.image;

  return (
    <article className="pt-28 sm:pt-32 lg:pt-36 pb-28 md:pb-20 bg-ivory">
      {/* Structured JSON-LD Product Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdPayload }}
      />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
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
          <span>{product.category}</span>
          <span>/</span>
          <span className="text-dark font-semibold">{product.name}</span>
        </nav>

        {/* Main 2-Column PDP */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Interactive Gallery */}
          <div className="lg:col-span-5 lg:sticky lg:top-32">
            <div className="relative rounded-3xl bg-cream/65 border border-forest/10 p-5 sm:p-7 flex items-center justify-center overflow-hidden shadow-xs">
              <img
                src={displayImage}
                alt={`${product.name} — Paradiese Sundry Crunchy`}
                className="w-full max-h-[460px] object-contain rounded-2xl drop-shadow-md"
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
            <div className="mt-3 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setActiveImageMode('poster')}
                className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                  activeImageMode === 'poster'
                    ? 'border-forest bg-cream/70 shadow-2xs'
                    : 'border-cream bg-ivory hover:bg-cream/40'
                }`}
              >
                <img
                  src={product.posterImage || product.image}
                  alt="Full pouch view"
                  className="w-11 h-11 rounded-lg object-contain bg-cream shrink-0"
                />
                <span className="text-xs font-semibold text-dark">Full Pouch</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveImageMode('showcase')}
                className={`flex items-center gap-2.5 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                  activeImageMode === 'showcase'
                    ? 'border-forest bg-cream/70 shadow-2xs'
                    : 'border-cream bg-ivory hover:bg-cream/40'
                }`}
              >
                <img
                  src={product.image}
                  alt="Ingredient showcase"
                  className="w-11 h-11 rounded-lg object-cover bg-cream shrink-0"
                />
                <span className="text-xs font-semibold text-dark">Ingredient View</span>
              </button>
            </div>
          </div>

          {/* Right Column: Pack Anchoring, Social Proof, PIN & Actions */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs uppercase font-semibold tracking-[0.2em] text-leaf">
                {product.category}
              </span>
              <span className="text-muted text-xs">•</span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-dark">
                <Star size={14} className="fill-gold text-gold" />
                {product.rating.toFixed(1)}
                <span className="text-muted font-normal">
                  ({product.reviewCount} verified reviews)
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
            <div className="mt-5 rounded-2xl bg-cream/65 border border-forest/10 p-4 sm:p-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-3xl sm:text-4xl font-bold text-forest">
                {formatInr(activeVariant.pricePaise)}
              </span>
              <span className="text-sm sm:text-base text-muted line-through">
                MRP {formatInr(activeVariant.mrpPaise)}
              </span>
              <span className="rounded-full bg-leaf/15 text-forest px-3 py-0.5 text-xs font-bold">
                Save {discountPct}% ({formatInr(savePaise)})
              </span>
              <div className="w-full flex flex-wrap items-center justify-between gap-2 pt-2 mt-1 border-t border-forest/10 text-xs text-muted">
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
                onClick={handleAddToCart}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full py-3.5 px-7 text-sm sm:text-base font-semibold transition-all shadow-sm cursor-pointer ${
                  added ? 'bg-leaf text-white' : 'bg-forest hover:bg-forest-deep text-cream'
                }`}
              >
                {added ? (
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

            {/* Inline PIN Serviceability Checker */}
            <div className="mt-5 rounded-2xl bg-cream/45 border border-cream p-4">
              <form onSubmit={handleCheckPin} className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-dark shrink-0">
                  <Truck size={15} className="text-forest" />
                  <span>Check Delivery:</span>
                </div>
                <div className="flex flex-1 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit PIN (e.g. 421302)"
                    aria-label="Delivery PIN code"
                    className="min-w-0 flex-1 rounded-xl border border-forest/15 bg-ivory px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-forest text-cream px-4 py-2 text-xs font-semibold hover:bg-forest-deep transition-colors cursor-pointer"
                  >
                    Check
                  </button>
                </div>
              </form>
              {pincodeResult && (
                <p
                  className={`mt-2 text-xs flex items-center gap-1.5 ${
                    pincodeResult.ok ? 'text-forest font-medium' : 'text-red-600'
                  }`}
                >
                  {pincodeResult.ok && <CheckCircle2 size={14} className="shrink-0" />}
                  <span>{pincodeResult.text}</span>
                </p>
              )}
            </div>

            {/* Trust & Legal Metrology Strip */}
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
              <div className="rounded-xl bg-cream/55 border border-cream p-3">
                <ShieldCheck size={15} className="text-leaf mb-1" />
                <div className="font-semibold text-dark">FSSAI Verified</div>
                <div className="text-muted">Lic {brandInfo.compliance.fssaiLicenseNumber}</div>
              </div>
              <div className="rounded-xl bg-cream/55 border border-cream p-3">
                <Sparkles size={15} className="text-leaf mb-1" />
                <div className="font-semibold text-dark">Zero Fillers</div>
                <div className="text-muted">100% pure single spice</div>
              </div>
              <div className="rounded-xl bg-cream/55 border border-cream p-3">
                <Package size={15} className="text-leaf mb-1" />
                <div className="font-semibold text-dark">Shelf Life</div>
                <div className="text-muted">{product.shelfLifeMonths} months sealed</div>
              </div>
              <div className="rounded-xl bg-cream/55 border border-cream p-3">
                <Truck size={15} className="text-leaf mb-1" />
                <div className="font-semibold text-dark">HSN {product.hsnCode}</div>
                <div className="text-muted">Origin: {brandInfo.compliance.countryOfOrigin}</div>
              </div>
            </div>

            {/* Tabbed Deep Details */}
            <div className="mt-7 border-t border-cream pt-6">
              <div className="flex gap-2 border-b border-cream pb-3 overflow-x-auto">
                {[
                  { id: 'ingredients', label: 'Ingredients & Storage' },
                  { id: 'culinary', label: 'Culinary Uses' },
                  { id: 'reviews', label: `Reviews (${product.reviewCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                      activeTab === tab.id
                        ? 'bg-forest text-cream'
                        : 'bg-cream/60 text-dark/75 hover:bg-cream'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 text-sm text-muted leading-relaxed">
                {activeTab === 'ingredients' && (
                  <div className="space-y-3">
                    <div>
                      <strong className="text-dark block text-xs uppercase tracking-wider mb-1">
                        Ingredients
                      </strong>
                      <p>{product.ingredients}</p>
                    </div>
                    <div>
                      <strong className="text-dark block text-xs uppercase tracking-wider mb-1">
                        Storage & Handling
                      </strong>
                      <p>{product.storage}</p>
                    </div>
                    <div className="text-xs">
                      <strong className="text-dark">Packer:</strong> {brandInfo.name}{' '}
                      {brandInfo.subname}, {brandInfo.headOffice.full}
                    </div>
                  </div>
                )}

                {activeTab === 'culinary' && (
                  <div>
                    <p className="mb-3">Recommended everyday dishes and seasoning applications:</p>
                    <div className="flex flex-wrap gap-2">
                      {product.applications.map((app) => (
                        <span
                          key={app}
                          className="rounded-full bg-cream px-3.5 py-1.5 text-xs font-semibold text-forest border border-forest/10"
                        >
                          {app}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'reviews' && (
                  <div className="space-y-3">
                    {product.reviews.map((rev) => (
                      <div
                        key={`${rev.author}-${rev.city}`}
                        className="rounded-2xl bg-cream/50 border border-cream p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-dark text-xs">
                            {rev.author} • <span className="text-muted font-normal">{rev.city}</span>
                          </div>
                          <span className="inline-flex items-center gap-0.5 text-xs font-bold text-forest">
                            <Star size={12} className="fill-gold text-gold" />
                            {rev.rating}.0
                          </span>
                        </div>
                        <div className="text-[11px] font-medium text-leaf mt-0.5">
                          Verified Buyer • {rev.useCase}
                        </div>
                        <p className="text-xs text-dark/80 mt-2">{rev.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Direct B2B / Enquiry Row */}
            <div className="mt-6 pt-5 border-t border-cream flex flex-wrap gap-3">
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

        {/* Related Pantry Picks */}
        <div className="mt-16 pt-12 border-t border-cream">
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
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
          onClick={handleAddToCart}
          className={`flex-1 max-w-[200px] inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 px-4 text-xs font-semibold shadow-sm cursor-pointer ${
            added ? 'bg-leaf text-white' : 'bg-forest text-cream'
          }`}
        >
          {added ? <Check size={15} /> : <ShoppingBag size={15} />}
          {added ? 'Added!' : 'Add to Cart'}
        </button>
      </div>
    </article>
  );
}
