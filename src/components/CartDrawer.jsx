import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Truck,
  MessageCircle,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import { useCart } from '../context/cartStore';
import { useStore } from '../context/StoreContext';
import { brandInfo } from '../data/products';
import { calculateOrderTotals, formatInr } from '../lib/commerce/money';
import { indianPincodeSchema } from '../lib/commerce/schemas';
import { setBodyScrollLocked } from '../lib/scrollLock';

export default function CartDrawer({ open, onClose }) {
  const lenis = useLenis();
  const { items, itemCount, summary, addItem, updateQuantity, removeItem, clearCart } = useCart();
  const { products, settings } = useStore();
  const [pincode, setPincode] = useState('');
  const [pincodeMessage, setPincodeMessage] = useState(null);
  const freeThreshold =
    settings.freeShippingThresholdPaise ?? brandInfo.freeShippingThresholdPaise;
  const stdShipping = settings.standardShippingPaise ?? brandInfo.standardShippingPaise;
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;

  useEffect(() => {
    setBodyScrollLocked('cart-drawer', open, lenis);

    const onKeyDown = (e) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      setBodyScrollLocked('cart-drawer', false, lenis);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, lenis]);

  // Contextual Goal-Gradient upsells: suggest low-cost essentials not already in cart
  const smartAddOns = useMemo(() => {
    const existingIds = new Set(items.map((i) => i.productId));
    return products
      .filter((p) => !existingIds.has(p.id) && p.variants[0]?.inStock !== false && p.variants[0]?.pricePaise <= 16000)
      .slice(0, 3);
  }, [items, products]);

  const { shippingPaise, grandTotalPaise: finalTotalPaise } = useMemo(
    () =>
      calculateOrderTotals(items, {
        freeShippingThresholdPaise: freeThreshold,
        standardShippingPaise: stdShipping,
        gstInclusive: true,
        isInterState: false,
      }),
    [items, freeThreshold, stdShipping]
  );

  if (typeof document === 'undefined') return null;

  const threshold = freeThreshold || 99900;
  const remainingForFreeShipping = Math.max(0, freeThreshold - summary.subtotalPaise);
  const progressPercent =
    freeThreshold === 0
      ? 100
      : Math.min(100, Math.round((summary.subtotalPaise / threshold) * 100));

  const handleCheckPincode = (e) => {
    e.preventDefault();
    const check = indianPincodeSchema.safeParse(pincode);
    if (!check.success) {
      setPincodeMessage({
        ok: false,
        text: check.error.issues[0]?.message || 'Invalid PIN code.',
      });
      return;
    }
    setPincodeMessage({
      ok: true,
      text: `Delivery available to ${check.data} • Dispatch from Bhiwandi Hub (Est. 3–5 days).`,
    });
  };

  const handleOrderViaWhatsApp = () => {
    const lines = items.map(
      (i) =>
        `• ${i.name} (${i.variantLabel}) x ${i.quantity} — ${formatInr(
          (i.unitPricePaise || 0) * i.quantity
        )}`
    );
    const pinLine = pincodeMessage?.ok ? `\nDelivery PIN: ${pincode}` : '';
    const msg = encodeURIComponent(
      `Hello Paradiese Sundry Crunchy! I would like to place an order:\n\n${lines.join(
        '\n'
      )}\n\nSubtotal: ${formatInr(summary.subtotalPaise)}\nShipping: ${
        shippingPaise === 0 ? 'FREE' : formatInr(shippingPaise)
      }\nTotal (incl. GST): ${formatInr(finalTotalPaise)}${pinLine}`
    );
    window.open(`https://wa.me/${supportWhatsapp}?text=${msg}`, '_blank');
  };

  return createPortal(
    <div
      className={`fixed inset-0 z-[110] transition-all duration-300 ${
        open ? 'opacity-100 pointer-events-auto visible' : 'opacity-0 pointer-events-none invisible'
      }`}
      aria-hidden={!open}
    >
      <div
        className="absolute inset-0 bg-forest-deep/60 backdrop-blur-xs"
        onClick={onClose}
        aria-label="Close cart drawer"
      />

      <aside
        className={`absolute top-0 right-0 h-[100dvh] w-full max-w-md bg-ivory shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Cart"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-cream bg-ivory shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-forest/10 flex items-center justify-center text-forest">
              <ShoppingBag size={18} />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-dark leading-tight">
                Your Pantry Cart
              </h2>
              <p className="text-[11px] text-muted">
                {itemCount} {itemCount === 1 ? 'pack' : 'packs'} selected
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close cart"
            className="w-9 h-9 rounded-full bg-cream flex items-center justify-center text-dark hover:bg-forest hover:text-cream transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Free Shipping Bar (Goal-Gradient Effect) */}
        <div className="px-5 py-3 bg-cream/60 border-b border-cream shrink-0">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="inline-flex items-center gap-1.5 font-medium text-dark/85">
              <Truck size={14} className="text-forest" />
              {remainingForFreeShipping === 0 && items.length > 0 ? (
                <span className="text-forest font-semibold">
                  You unlocked FREE Pan-India shipping!
                </span>
              ) : (
                <span>
                  Add <strong className="text-forest">{formatInr(remainingForFreeShipping)}</strong>{' '}
                  more for FREE shipping
                </span>
              )}
            </span>
          </div>
          <div className="w-full h-1.5 bg-forest/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-leaf to-forest rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Cart Items + Smart Pantry Cross-Sells */}
        <div data-lenis-prevent className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {items.length === 0 ? (
            <div className="text-center py-10 px-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-cream flex items-center justify-center text-forest/60 mb-3">
                <ShoppingBag size={24} />
              </div>
              <h3 className="font-serif text-lg font-bold text-dark">Your cart is empty</h3>
              <p className="text-xs sm:text-sm text-muted mt-1.5 max-w-xs mx-auto">
                Add dehydrated vegetable powders, spice blends, or superfoods to start building your order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 inline-flex items-center justify-center rounded-full bg-forest text-cream px-6 py-2.5 text-xs font-semibold hover:bg-forest-deep transition-colors cursor-pointer"
              >
                Browse Products
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.sku}
                className="flex gap-3 p-3 rounded-xl bg-cream/40 border border-cream"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-16 h-16 rounded-lg object-cover bg-cream shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-serif font-bold text-sm text-dark truncate">
                        {item.name}
                      </h4>
                      <p className="text-[11px] text-muted">
                        Pack: <strong className="text-dark/80">{item.variantLabel}</strong> • {item.sku}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.sku)}
                      aria-label={`Remove ${item.name} ${item.variantLabel}`}
                      className="text-muted hover:text-red-600 transition-colors p-1 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-full border border-forest/20 bg-ivory">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.sku, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-7 h-7 flex items-center justify-center text-forest hover:bg-cream rounded-l-full cursor-pointer"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-2.5 text-xs font-bold text-dark">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.sku, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-7 h-7 flex items-center justify-center text-forest hover:bg-cream rounded-r-full cursor-pointer"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <span className="text-sm font-bold text-forest">
                      {formatInr((item.unitPricePaise || 0) * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Contextual Goal-Gradient Cross-Sell Strip */}
          {remainingForFreeShipping > 0 && smartAddOns.length > 0 && (
            <div className="pt-4 mt-2 border-t border-cream">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-leaf mb-2.5">
                <Sparkles size={13} />
                <span>Complete Your Pantry</span>
              </div>
              <div className="space-y-2">
                {smartAddOns.map((prod) => {
                  const baseVar = prod.variants[0];
                  return (
                    <div
                      key={prod.id}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-cream/55 border border-forest/10"
                    >
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-11 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-dark truncate">{prod.name}</div>
                        <div className="text-[11px] text-forest font-bold">
                          {formatInr(baseVar.pricePaise)}{' '}
                          <span className="text-muted font-normal">/ {baseVar.weightLabel}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          addItem({
                            productId: prod.id,
                            sku: baseVar.sku,
                            name: prod.name,
                            variantLabel: baseVar.weightLabel,
                            quantity: 1,
                            unitPricePaise: baseVar.pricePaise,
                            gstRatePercent: prod.gstRatePercent,
                            image: prod.image,
                          })
                        }
                        className="rounded-full bg-forest hover:bg-forest-deep text-cream px-3 py-1.5 text-[11px] font-semibold shrink-0 cursor-pointer transition-colors"
                      >
                        + Add
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Cart Footer Summary & Pincode Check */}
        {items.length > 0 && (
          <div className="border-t border-cream bg-ivory px-5 py-4 shrink-0 space-y-3.5">
            <form onSubmit={handleCheckPincode} className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (pincodeMessage) setPincodeMessage(null);
                }}
                placeholder="Enter 6-digit delivery PIN"
                className="min-w-0 flex-1 rounded-xl border border-forest/15 bg-cream/40 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
                aria-label="Delivery PIN code"
              />
              <button
                type="submit"
                className="rounded-xl bg-cream hover:bg-forest text-forest hover:text-cream border border-forest/15 px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                Check PIN
              </button>
            </form>
            {pincodeMessage && (
              <p
                className={`text-[11px] flex items-center gap-1.5 ${
                  pincodeMessage.ok ? 'text-forest font-medium' : 'text-red-600'
                }`}
              >
                {pincodeMessage.ok && <CheckCircle2 size={13} className="shrink-0" />}
                <span>{pincodeMessage.text}</span>
              </p>
            )}

            <div className="space-y-1.5 text-xs border-t border-cream pt-3">
              <div className="flex justify-between text-muted">
                <span>Subtotal (incl. 5% GST of {formatInr(summary.totalGstPaise)})</span>
                <span className="font-medium text-dark">{formatInr(summary.subtotalPaise)}</span>
              </div>
              <div className="flex justify-between text-muted">
                <span>Shipping</span>
                <span className="font-medium text-forest">
                  {shippingPaise === 0 ? 'FREE' : formatInr(shippingPaise)}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-dark pt-1.5 border-t border-cream">
                <span>Estimated Total</span>
                <span className="text-forest">{formatInr(finalTotalPaise)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Link
                to="/checkout"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest hover:bg-leaf text-cream py-3 text-sm font-semibold shadow-sm transition-colors"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight size={16} />
              </Link>

              <button
                type="button"
                onClick={handleOrderViaWhatsApp}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-[#25D366]/40 bg-[#25D366]/10 hover:bg-[#25D366]/20 text-forest py-2.5 text-xs font-semibold transition-colors cursor-pointer"
              >
                <MessageCircle size={15} className="text-[#169C46]" />
                Quick Order via WhatsApp
              </button>

              <div className="flex items-center justify-between text-[11px] text-muted pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck size={12} className="text-leaf" />
                  Secured by Razorpay UPI &amp; Cards
                </span>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-muted hover:text-red-600 underline cursor-pointer"
                >
                  Clear cart
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
    </div>,
    document.body
  );
}
