import { useEffect, useRef, useState } from 'react';
import {
  X,
  Package,
  MessageCircle,
  Mail,
  Sparkles,
  Check,
  Share2,
  ShoppingBag,
  ShieldCheck,
} from 'lucide-react';
import { useLenis } from 'lenis/react';
import { brandInfo } from '../data/products';
import { useCart } from '../context/cartStore';
import { formatInr } from '../lib/commerce/money';

export default function ProductDetail({ product, onClose, onOpenCart }) {
  const lenis = useLenis();
  const { addItem } = useCart();
  const overlayRef = useRef(null);

  const [selectedSize, setSelectedSize] = useState(product?.sizes?.[0] || '100 g');
  const [copied, setCopied] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    lenis?.stop();
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      lenis?.start();
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, lenis]);

  if (!product) return null;

  const activeVariant =
    product.variants?.find((v) => v.weightLabel === selectedSize) || product.variants?.[0];

  const discountPct =
    activeVariant?.mrpPaise && activeVariant?.pricePaise
      ? Math.round(
          ((activeVariant.mrpPaise - activeVariant.pricePaise) / activeVariant.mrpPaise) * 100
        )
      : 0;

  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };

  const handleCopyLink = () => {
    const shareUrl = `https://paradiesesundrycrunchy.com/#products`;
    navigator.clipboard
      ?.writeText?.(shareUrl)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      })
      .catch(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      });
  };

  const handleAddToCart = () => {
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
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const handleEnquire = (method) => {
    const text = encodeURIComponent(
      `Hello Paradiese, I am interested in inquiring about ${product.name} (${selectedSize} pack — SKU ${activeVariant.sku}) via paradiesesundrycrunchy.com.`
    );
    if (method === 'whatsapp') {
      window.open(`https://wa.me/${brandInfo.whatsapp}?text=${text}`, '_blank');
    } else {
      window.location.href = `mailto:${brandInfo.email}?subject=Enquiry for ${product.name}&body=${text}`;
    }
  };

  return (
    <div
      ref={overlayRef}
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-8 animate-fade-in"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-product-title"
    >
      <div
        data-lenis-prevent
        className="bg-ivory rounded-2xl sm:rounded-3xl max-w-4xl w-full max-h-[95vh] sm:max-h-[92vh] overflow-y-auto shadow-2xl border border-cream flex flex-col relative animate-scale-up"
      >
        {/* Sticky Close Button */}
        <div className="sticky top-0 z-20 flex justify-end p-4 bg-gradient-to-b from-ivory via-ivory/90 to-transparent pointer-events-none">
          <button
            onClick={onClose}
            className="pointer-events-auto w-10 h-10 rounded-full bg-cream/90 hover:bg-cream border border-forest/10 flex items-center justify-center text-dark/80 hover:text-dark transition-colors shadow-xs cursor-pointer"
            aria-label="Close product view"
          >
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        {/* Modal Main Body */}
        <div className="px-4 sm:px-6 md:px-10 pb-8 sm:pb-10 -mt-2">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 lg:gap-12 items-center">
            {/* Left: Product Imagery Card */}
            <div className="md:col-span-5 flex flex-col items-center">
              <div className="bg-cream/60 rounded-2xl p-4 sm:p-5 border border-forest/10 w-full flex items-center justify-center overflow-hidden shadow-xs">
                <img
                  src={product.posterImage || product.image}
                  alt={`${product.name} — Paradiese Sundry Crunchy packaging`}
                  className="w-full max-h-[420px] object-contain rounded-xl drop-shadow-md"
                  width={400}
                  height={500}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <Sparkles size={13} className="text-leaf" />
                  SKU: <strong className="text-dark/80">{activeVariant?.sku}</strong>
                </span>
                <span>•</span>
                <span>HSN: {product.hsnCode}</span>
                <span>•</span>
                <span>Shelf Life: {product.shelfLifeMonths} mos</span>
              </div>
            </div>

            {/* Right: Product Details & Size Selector */}
            <div className="md:col-span-7 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase font-semibold tracking-[0.2em] text-leaf">
                  {product.category}
                </span>
                <span className="text-muted text-xs">•</span>
                <span className="text-xs text-gold font-medium">100% Natural</span>
              </div>

              <h2
                id="modal-product-title"
                className="font-serif text-3xl sm:text-4xl font-bold text-dark mt-2 tracking-tight"
              >
                {product.name}
              </h2>

              {product.tagline && (
                <p className="text-xs font-medium text-forest/80 tracking-wide mt-1 uppercase">
                  {product.tagline}
                </p>
              )}

              {/* Price & MRP Block */}
              {activeVariant && (
                <div className="mt-4 flex items-baseline flex-wrap gap-3 bg-cream/55 border border-cream rounded-xl px-4 py-3">
                  <span className="text-2xl sm:text-3xl font-bold text-forest">
                    {formatInr(activeVariant.pricePaise)}
                  </span>
                  <span className="text-sm text-muted line-through">
                    MRP {formatInr(activeVariant.mrpPaise)}
                  </span>
                  {discountPct > 0 && (
                    <span className="text-xs font-bold bg-leaf/15 text-forest px-2.5 py-0.5 rounded-full">
                      Save {discountPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-muted w-full sm:w-auto sm:ml-auto">
                    Incl. {product.gstRatePercent}% GST • Origin: {brandInfo.compliance.countryOfOrigin}
                  </span>
                </div>
              )}

              <p className="text-muted text-sm sm:text-base mt-4 leading-relaxed">
                {product.description}
              </p>

              {/* Available Packaging Sizes */}
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-dark/90 flex items-center gap-1.5">
                    <Package size={15} className="text-forest" />
                    Select Pack Size
                  </span>
                  <span className="text-[11px] text-muted">MRP updates per pack</span>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:gap-3">
                  {product.sizes.map((size) => {
                    const isSelected = selectedSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => setSelectedSize(size)}
                        className={`py-2 px-1 text-center rounded-xl text-xs sm:text-sm font-semibold transition-all border cursor-pointer ${
                          isSelected
                            ? 'bg-forest text-cream border-forest shadow-xs'
                            : 'bg-cream/60 text-dark/80 border-cream hover:bg-cream hover:border-forest/20'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Culinary Applications */}
              <div className="mt-5">
                <span className="text-xs font-semibold uppercase tracking-wider text-dark/90 block mb-2">
                  Culinary Applications
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {product.applications.map((app) => (
                    <span
                      key={app}
                      className="bg-cream text-dark/75 rounded-lg px-2.5 py-1 text-xs font-medium border border-cream"
                    >
                      {app}
                    </span>
                  ))}
                </div>
              </div>

              {/* Primary Commerce CTA: Add to Cart */}
              <div className="mt-6 pt-5 border-t border-cream flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-all shadow-sm cursor-pointer ${
                    added
                      ? 'bg-leaf text-white'
                      : 'bg-forest hover:bg-forest-deep text-cream'
                  }`}
                >
                  {added ? (
                    <>
                      <Check size={17} strokeWidth={2.5} />
                      Added {selectedSize} to Cart
                    </>
                  ) : (
                    <>
                      <ShoppingBag size={17} />
                      Add to Cart — {formatInr(activeVariant?.pricePaise || 0)}
                    </>
                  )}
                </button>

                {onOpenCart && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCart();
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-semibold bg-cream hover:bg-forest/10 text-forest border border-forest/15 transition-colors cursor-pointer"
                  >
                    View Cart
                  </button>
                )}
              </div>

              {/* Secondary Direct Enquiry CTAs */}
              <div className="mt-3 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => handleEnquire('whatsapp')}
                  className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20BA5A] text-white rounded-full px-4 py-2.5 text-xs font-semibold transition-colors shadow-xs cursor-pointer"
                >
                  <MessageCircle size={15} />
                  WhatsApp Enquiry
                </button>

                <button
                  type="button"
                  onClick={() => handleEnquire('email')}
                  className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 bg-cream hover:bg-forest hover:text-cream text-forest border border-forest/15 rounded-full px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Mail size={15} />
                  Email Enquiry
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck size={13} className="text-leaf" />
                  FSSAI Lic: {brandInfo.compliance.fssaiLicenseNumber} (Sample)
                </span>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`inline-flex items-center gap-1 font-medium px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                    copied ? 'bg-leaf/15 text-forest font-semibold' : 'hover:text-forest'
                  }`}
                >
                  {copied ? <Check size={12} className="text-leaf" /> : <Share2 size={12} />}
                  {copied ? 'Copied!' : 'Copy link'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
