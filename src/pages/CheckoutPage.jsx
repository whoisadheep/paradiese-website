import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  LocateFixed,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Truck,
  AlertCircle,
} from 'lucide-react';
import { brandInfo } from '../data/products';
import { useCart } from '../context/cartStore';
import { useStore } from '../context/StoreContext';
import { calculateOrderTotals, formatInr } from '../lib/commerce/money';
import { INDIAN_STATES } from '../lib/commerce/location';
import { shippingAddressSchema } from '../lib/commerce/schemas';
import { usePageSeo } from '../hooks/usePageSeo';

function saveOrderReceiptSession(orderNumber, payload) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(`paradiese_last_order_${orderNumber}`, JSON.stringify(payload));
  } catch {
    // Ignore storage errors safely
  }
}

function loadRazorpayScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      const status = existing.dataset.rzpStatus;
      if (status === 'ready' || window.Razorpay) {
        resolve(Boolean(window.Razorpay));
        return;
      }
      if (status === 'error') {
        // Remove previously failed tag so retry creates a clean request
        existing.remove();
      } else {
        const timeout = setTimeout(() => resolve(Boolean(window.Razorpay)), 10000);
        existing.addEventListener(
          'load',
          () => {
            clearTimeout(timeout);
            resolve(Boolean(window.Razorpay));
          },
          { once: true }
        );
        existing.addEventListener(
          'error',
          () => {
            clearTimeout(timeout);
            resolve(false);
          },
          { once: true }
        );
        return;
      }
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.rzpStatus = 'loading';
    const timeout = setTimeout(() => {
      script.dataset.rzpStatus = 'error';
      resolve(false);
    }, 10000);

    script.onload = () => {
      clearTimeout(timeout);
      script.dataset.rzpStatus = 'ready';
      resolve(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      clearTimeout(timeout);
      script.dataset.rzpStatus = 'error';
      resolve(false);
    };
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { items, clearCart } = useCart();
  const { settings } = useStore();

  const [address, setAddress] = useState({
    fullName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: 'Maharashtra',
    pincode: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('PREPAID');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Location autofill state (GPS reverse-geocode + 6-digit PIN lookup)
  const [locating, setLocating] = useState(false);
  const [pinLookupLoading, setPinLookupLoading] = useState(false);
  const [locationFeedback, setLocationFeedback] = useState(null); // { type: 'success'|'error', message, attribution? }
  const [suggestedLocalities, setSuggestedLocalities] = useState([]);
  const line1InputRef = useRef(null);
  const touchedFieldsRef = useRef({});
  const lastResolvedPinRef = useRef('');
  const lookupSeqRef = useRef(0);

  usePageSeo({
    title: 'Secure Checkout | PARADIESE — Sundry Crunchy',
    description: 'Complete your Paradiese Sundry Crunchy order via Razorpay UPI/Cards or Cash on Delivery.',
    path: '/checkout',
    noindex: true,
  });

  const isInterState = address.state.trim().toLowerCase() !== 'maharashtra';

  const summary = useMemo(
    () =>
      calculateOrderTotals(items, {
        freeShippingThresholdPaise:
          settings.freeShippingThresholdPaise ?? brandInfo.freeShippingThresholdPaise,
        standardShippingPaise:
          settings.standardShippingPaise ?? brandInfo.standardShippingPaise,
        gstInclusive: true,
        isInterState,
      }),
    [items, isInterState, settings]
  );

  const handleField = (field, value) => {
    touchedFieldsRef.current[field] = true;
    if (field === 'pincode' && value !== lastResolvedPinRef.current) {
      lastResolvedPinRef.current = '';
    }
    setAddress((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (serverError) setServerError(null);
  };

  // Auto-populate City & State when a valid 6-digit Indian PIN code is typed
  useEffect(() => {
    const pin = address.pincode.trim();
    if (!/^[1-9][0-9]{5}$/.test(pin)) {
      setPinLookupLoading(false);
      if (pin.length < 6) {
        setSuggestedLocalities([]);
      }
      return undefined;
    }

    if (pin === lastResolvedPinRef.current) {
      return undefined;
    }

    const controller = new AbortController();
    const requestId = ++lookupSeqRef.current;
    setPinLookupLoading(true);

    (async () => {
      try {
        const res = await fetch(`/api/location?pincode=${encodeURIComponent(pin)}`, {
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (controller.signal.aborted || lookupSeqRef.current !== requestId) return;

        if (!res.ok || !data.ok) {
          setSuggestedLocalities([]);
          setLocationFeedback({
            type: 'error',
            message: data.error || 'PIN code not recognized. Please enter City & State manually.',
          });
          return;
        }

        lastResolvedPinRef.current = pin;
        setSuggestedLocalities(Array.isArray(data.localities) ? data.localities.slice(0, 5) : []);

        setAddress((prev) => ({
          ...prev,
          city: !touchedFieldsRef.current.city && data.city ? data.city : prev.city,
          state:
            !touchedFieldsRef.current.state && data.state && INDIAN_STATES.includes(data.state)
              ? data.state
              : prev.state,
        }));
        setErrors((prev) => ({
          ...prev,
          city: data.city && !touchedFieldsRef.current.city ? undefined : prev.city,
          pincode: undefined,
        }));
        setLocationFeedback({
          type: 'success',
          message: `PIN verified: ${[data.city, data.state].filter(Boolean).join(', ')}`,
          attribution: data.attribution || 'India Post',
        });
      } catch (err) {
        if (err?.name === 'AbortError') return;
        setLocationFeedback({
          type: 'error',
          message: 'Could not verify PIN automatically right now. You can enter City & State manually.',
        });
      } finally {
        if (!controller.signal.aborted && lookupSeqRef.current === requestId) {
          setPinLookupLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [address.pincode]);

  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationFeedback({
        type: 'error',
        message: 'Location detection is not supported in this browser. Enter your 6-digit PIN code instead.',
      });
      return;
    }

    setLocating(true);
    setLocationFeedback(null);
    const requestId = ++lookupSeqRef.current;

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        if (lookupSeqRef.current !== requestId) return;
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        try {
          const res = await fetch(
            `/api/location?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
          );
          const data = await res.json().catch(() => ({}));
          if (lookupSeqRef.current !== requestId) return;

          if (!res.ok || !data.ok) {
            setLocationFeedback({
              type: 'error',
              message:
                data.error ||
                'Unable to match your GPS location to an address. Enter your 6-digit PIN code instead.',
            });
            return;
          }

          if (data.pincode) {
            lastResolvedPinRef.current = data.pincode;
          }
          setSuggestedLocalities(
            Array.isArray(data.localities) ? data.localities.slice(0, 5) : []
          );

          // Reset manual touch flags for fields explicitly requested from GPS,
          // while preserving Flat/House No. (line1) so user always adds exact door/shop details.
          touchedFieldsRef.current.city = false;
          touchedFieldsRef.current.state = false;
          touchedFieldsRef.current.pincode = false;

          setAddress((prev) => ({
            ...prev,
            pincode: data.pincode || prev.pincode,
            city: data.city || prev.city,
            state:
              data.state && INDIAN_STATES.includes(data.state) ? data.state : prev.state,
            line2:
              !touchedFieldsRef.current.line2 && data.locality ? data.locality : prev.line2,
          }));

          setErrors((prev) => ({
            ...prev,
            pincode: data.pincode ? undefined : prev.pincode,
            city: data.city ? undefined : prev.city,
          }));

          const summaryParts = [data.locality, data.city, data.state].filter(Boolean);
          setLocationFeedback({
            type: 'success',
            message:
              summaryParts.length > 0
                ? `Location detected (${summaryParts.join(', ')}). Please confirm your Flat / House / Shop No.`
                : 'Location detected. Please confirm your full street address.',
            attribution: data.attribution,
          });

          if (line1InputRef.current && !line1InputRef.current.value.trim()) {
            line1InputRef.current.focus();
          }
        } catch {
          if (lookupSeqRef.current === requestId) {
            setLocationFeedback({
              type: 'error',
              message: 'Network error while fetching location. Try entering your 6-digit PIN code.',
            });
          }
        } finally {
          if (lookupSeqRef.current === requestId) {
            setLocating(false);
          }
        }
      },
      (geoError) => {
        if (lookupSeqRef.current !== requestId) return;
        setLocating(false);
        if (geoError?.code === 1) {
          setLocationFeedback({
            type: 'error',
            message: 'Location permission denied. Enter your 6-digit PIN code to auto-fill City & State.',
          });
        } else {
          setLocationFeedback({
            type: 'error',
            message: 'Could not get GPS fix right now. Enter your 6-digit PIN code to auto-fill City & State.',
          });
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setServerError(null);

    const parsedAddress = shippingAddressSchema.safeParse(address);
    if (!parsedAddress.success) {
      const nextErrors = {};
      for (const issue of parsedAddress.error.issues) {
        const key = issue.path[0];
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const createRes = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ sku: i.sku, quantity: i.quantity })),
          shippingAddress: parsedAddress.data,
          paymentMethod,
        }),
      });

      const createData = await createRes.json().catch(() => ({}));
      if (!createRes.ok) {
        setServerError(createData.error || 'Unable to create order. Please try again.');
        setSubmitting(false);
        return;
      }

      const buildReceiptUrl = (orderNumber, receiptToken) =>
        receiptToken
          ? `/orders/${orderNumber}?token=${encodeURIComponent(receiptToken)}`
          : `/orders/${orderNumber}`;

      if (paymentMethod === 'COD') {
        const navPayload = { order: createData, address: parsedAddress.data, items };
        saveOrderReceiptSession(createData.orderNumber, navPayload);
        clearCart();
        navigate(buildReceiptUrl(createData.orderNumber, createData.receiptToken), {
          state: navPayload,
        });
        return;
      }

      // PREPAID: Load Razorpay Checkout modal
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !createData.razorpay?.orderId) {
        setServerError('Unable to load Razorpay Checkout popup. Please check your connection.');
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: createData.razorpay.keyId,
        amount: createData.razorpay.amount,
        currency: createData.razorpay.currency,
        name: `${brandInfo.name} ${brandInfo.subname}`,
        description: `Order ${createData.orderNumber}`,
        image: `${window.location.origin}/images/brand-logo-hi-res.webp`,
        order_id: createData.razorpay.orderId,
        prefill: {
          name: parsedAddress.data.fullName,
          contact: parsedAddress.data.phone,
        },
        theme: {
          color: '#123F2A',
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
          },
        },
        handler: async (rzpResponse) => {
          const baseReceipt = {
            order: {
              ...createData,
              paymentId: rzpResponse.razorpay_payment_id,
              paymentStatus: 'PAID',
            },
            address: parsedAddress.data,
            items,
          };

          try {
            const verifyRes = await fetch('/api/orders/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderNumber: createData.orderNumber,
                razorpay_order_id: rzpResponse.razorpay_order_id,
                razorpay_payment_id: rzpResponse.razorpay_payment_id,
                razorpay_signature: rzpResponse.razorpay_signature,
              }),
            });

            if (!verifyRes.ok) {
              const verifyData = await verifyRes.json().catch(() => ({}));
              // Never leave cart active & prompt a second debit if payment succeeded on Razorpay
              if (verifyRes.status >= 500) {
                const pendingReceipt = {
                  ...baseReceipt,
                  order: { ...baseReceipt.order, paymentStatus: 'PENDING_VERIFICATION' },
                };
                saveOrderReceiptSession(createData.orderNumber, pendingReceipt);
                clearCart();
                navigate(buildReceiptUrl(createData.orderNumber, createData.receiptToken), {
                  state: pendingReceipt,
                });
                return;
              }
              setServerError(verifyData.error || 'Payment verification failed.');
              setSubmitting(false);
              return;
            }

            saveOrderReceiptSession(createData.orderNumber, baseReceipt);
            clearCart();
            navigate(buildReceiptUrl(createData.orderNumber, createData.receiptToken), {
              state: baseReceipt,
            });
          } catch {
            const pendingReceipt = {
              ...baseReceipt,
              order: { ...baseReceipt.order, paymentStatus: 'PENDING_VERIFICATION' },
            };
            saveOrderReceiptSession(createData.orderNumber, pendingReceipt);
            clearCart();
            navigate(buildReceiptUrl(createData.orderNumber, createData.receiptToken), {
              state: pendingReceipt,
            });
          }
        },
      });

      rzp.on('payment.failed', (failEvent) => {
        setServerError(
          failEvent?.error?.description || 'Payment was declined. You can retry with UPI or COD.'
        );
        setSubmitting(false);
      });

      rzp.open();
    } catch {
      setServerError('Network error while connecting to checkout server.');
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="pt-32 pb-24 px-4 text-center max-w-xl mx-auto min-h-[70vh]">
        <div className="w-16 h-16 mx-auto rounded-full bg-cream flex items-center justify-center text-forest mb-4">
          <ShoppingBag size={26} />
        </div>
        <h1 className="font-serif text-3xl font-bold text-dark">Your cart is empty</h1>
        <p className="text-sm text-muted mt-2">
          Add dehydrated vegetable powders, spice blends, or pantry trios before checking out.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-forest text-cream px-7 py-3 text-sm font-semibold hover:bg-forest-deep transition-colors"
        >
          Browse Pantry Essentials
        </Link>
      </section>
    );
  }

  return (
    <section className="pt-28 sm:pt-32 lg:pt-36 pb-20 bg-ivory min-h-[80vh]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
          <div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline mb-2"
            >
              <ArrowLeft size={14} />
              Continue Shopping
            </Link>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-dark">
              Secure Checkout
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-cream px-4 py-2 text-xs font-semibold text-forest border border-forest/15">
            <Lock size={14} className="text-leaf" />
            256-Bit Encrypted Razorpay Checkout
          </div>
        </div>

        {/* Step Indicator (Goal-Gradient Effect) */}
        <div className="mb-8 flex items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-forest">
            <span className="w-5 h-5 rounded-full bg-forest text-cream flex items-center justify-center text-[11px]">
              1
            </span>
            Address
          </span>
          <span className="h-[1px] w-8 bg-forest/25" />
          <span className="inline-flex items-center gap-1.5 text-forest">
            <span className="w-5 h-5 rounded-full bg-forest text-cream flex items-center justify-center text-[11px]">
              2
            </span>
            Payment Method
          </span>
          <span className="h-[1px] w-8 bg-forest/25" />
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="w-5 h-5 rounded-full bg-cream text-dark flex items-center justify-center text-[11px]">
              3
            </span>
            Confirmation
          </span>
        </div>

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8" noValidate>
          {/* Left Column: Address & Payment Method */}
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-3xl bg-cream/45 border border-cream p-6 sm:p-8 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-bold text-dark">1. Delivery Address</h2>
                <button
                  type="button"
                  onClick={handleUseCurrentLocation}
                  disabled={locating}
                  className="inline-flex items-center gap-1.5 rounded-full border border-forest/25 bg-ivory px-3.5 py-1.5 text-xs font-semibold text-forest hover:bg-forest hover:text-cream transition-colors disabled:opacity-60"
                >
                  {locating ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Detecting location…
                    </>
                  ) : (
                    <>
                      <LocateFixed size={14} />
                      Use Current Location
                    </>
                  )}
                </button>
              </div>

              {locationFeedback && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`rounded-2xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
                    locationFeedback.type === 'success'
                      ? 'bg-leaf/10 border-leaf/25 text-forest'
                      : 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800/60 dark:text-amber-200'
                  }`}
                >
                  {locationFeedback.type === 'success' ? (
                    <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-leaf" />
                  ) : (
                    <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-700" />
                  )}
                  <div className="flex-1">
                    <p className="font-medium leading-relaxed">{locationFeedback.message}</p>
                    {locationFeedback.attribution && (
                      <p className="text-[10px] text-muted mt-0.5">{locationFeedback.attribution}</p>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chk-name" className="block text-xs font-semibold text-dark/85 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="chk-name"
                    type="text"
                    value={address.fullName}
                    onChange={(e) => handleField('fullName', e.target.value)}
                    placeholder="Recipient full name"
                    className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                  />
                  {errors.fullName && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.fullName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-semibold text-dark/85 mb-1">
                    Mobile Number (WhatsApp Updates) *
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    value={address.phone}
                    onChange={(e) => handleField('phone', e.target.value)}
                    placeholder="9920329133"
                    className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                  />
                  {errors.phone && <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="chk-line1" className="block text-xs font-semibold text-dark/85 mb-1">
                  House / Flat / Street Address *
                </label>
                <input
                  ref={line1InputRef}
                  id="chk-line1"
                  type="text"
                  value={address.line1}
                  onChange={(e) => handleField('line1', e.target.value)}
                  placeholder="Flat 402, Shanti Residency, MG Road"
                  className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                />
                {errors.line1 && <p className="text-[11px] text-red-600 mt-1">{errors.line1}</p>}
              </div>

              <div>
                <label htmlFor="chk-line2" className="block text-xs font-semibold text-dark/85 mb-1">
                  Landmark / Area (Optional)
                </label>
                <input
                  id="chk-line2"
                  type="text"
                  value={address.line2}
                  onChange={(e) => handleField('line2', e.target.value)}
                  placeholder="Near City Mall"
                  className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                />
                {suggestedLocalities.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-muted">Area suggestions:</span>
                    {suggestedLocalities.map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => handleField('line2', area)}
                        className="rounded-full border border-forest/20 bg-ivory px-2.5 py-0.5 text-[11px] font-medium text-forest hover:bg-forest hover:text-cream transition-colors"
                      >
                        {area}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="chk-pin" className="block text-xs font-semibold text-dark/85 mb-1">
                    PIN Code *
                  </label>
                  <div className="relative">
                    <input
                      id="chk-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={address.pincode}
                      onChange={(e) =>
                        handleField('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      placeholder="421302"
                      className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest pr-8"
                    />
                    {pinLookupLoading && (
                      <Loader2
                        size={14}
                        className="animate-spin text-forest absolute right-3 top-1/2 -translate-y-1/2"
                        aria-label="Looking up PIN code"
                      />
                    )}
                  </div>
                  {errors.pincode && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.pincode}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="chk-city" className="block text-xs font-semibold text-dark/85 mb-1">
                    City *
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    value={address.city}
                    onChange={(e) => handleField('city', e.target.value)}
                    placeholder="Thane"
                    className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                  />
                  {errors.city && <p className="text-[11px] text-red-600 mt-1">{errors.city}</p>}
                </div>

                <div>
                  <label htmlFor="chk-state" className="block text-xs font-semibold text-dark/85 mb-1">
                    State *
                  </label>
                  <select
                    id="chk-state"
                    value={address.state}
                    onChange={(e) => handleField('state', e.target.value)}
                    className="w-full rounded-xl border border-forest/15 bg-ivory px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                  >
                    {INDIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Payment Method */}
            <div className="rounded-3xl bg-cream/45 border border-cream p-6 sm:p-8 space-y-4">
              <h2 className="font-serif text-xl font-bold text-dark">2. Payment Method</h2>

              <div className="space-y-3">
                <label
                  className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === 'PREPAID'
                      ? 'bg-ivory border-forest ring-2 ring-forest/15'
                      : 'bg-ivory/60 border-cream hover:bg-ivory'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="PREPAID"
                    checked={paymentMethod === 'PREPAID'}
                    onChange={() => setPaymentMethod('PREPAID')}
                    className="mt-1 accent-forest"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-dark inline-flex items-center gap-2">
                        <CreditCard size={16} className="text-forest" />
                        UPI, Cards, NetBanking & Wallets (Razorpay)
                      </span>
                      <span className="rounded-full bg-leaf/15 text-forest px-2.5 py-0.5 text-[10px] font-bold">
                        Recommended
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">
                      1-tap GPay, PhonePe, Paytm UPI, Visa/Mastercard/RuPay & priority dispatch.
                    </p>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition-all ${
                    paymentMethod === 'COD'
                      ? 'bg-ivory border-forest ring-2 ring-forest/15'
                      : 'bg-ivory/60 border-cream hover:bg-ivory'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="mt-1 accent-forest"
                  />
                  <div className="flex-1">
                    <span className="font-semibold text-sm text-dark inline-flex items-center gap-2">
                      <Banknote size={16} className="text-forest" />
                      Cash on Delivery (COD)
                    </span>
                    <p className="text-xs text-muted mt-1">
                      Pay in cash or UPI QR when your package arrives at your doorstep.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Right Column: Server-Verified Order Summary */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-cream/65 border border-forest/10 p-6 sm:p-7 sticky top-32 space-y-5">
              <h2 className="font-serif text-xl font-bold text-dark">Order Summary</h2>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.sku} className="flex items-center gap-3">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-12 h-12 rounded-lg object-cover bg-ivory shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-dark truncate">{item.name}</div>
                      <div className="text-[11px] text-muted">
                        {item.variantLabel} × {item.quantity}
                      </div>
                    </div>
                    <div className="text-xs font-bold text-forest">
                      {formatInr((item.unitPricePaise || 0) * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-forest/10 pt-4 space-y-2 text-xs">
                <div className="flex justify-between text-muted">
                  <span>Taxable Value</span>
                  <span>{formatInr(summary.taxablePaise)}</span>
                </div>
                {isInterState ? (
                  <div className="flex justify-between text-muted">
                    <span>IGST (5% — Inter-State)</span>
                    <span>{formatInr(summary.igstPaise)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-muted">
                      <span>CGST (2.5%)</span>
                      <span>{formatInr(summary.cgstPaise)}</span>
                    </div>
                    <div className="flex justify-between text-muted">
                      <span>SGST (2.5%)</span>
                      <span>{formatInr(summary.sgstPaise)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Truck size={13} />
                    Shipping
                  </span>
                  <span className="font-semibold text-forest">
                    {summary.shippingPaise === 0 ? 'FREE' : formatInr(summary.shippingPaise)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-dark pt-3 border-t border-forest/10">
                  <span>Total Payable</span>
                  <span className="text-forest">{formatInr(summary.grandTotalPaise)}</span>
                </div>
              </div>

              {serverError && (
                <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{serverError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream py-3.5 px-6 text-sm font-semibold shadow-sm transition-all cursor-pointer"
              >
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'PREPAID'
                    ? `Pay Securely — ${formatInr(summary.grandTotalPaise)}`
                    : `Place COD Order — ${formatInr(summary.grandTotalPaise)}`}
              </button>

              <p className="text-[11px] text-muted flex items-center justify-center gap-1.5 text-center">
                <ShieldCheck size={13} className="text-leaf shrink-0" />
                Totals & GST are re-verified server-side before charging.
              </p>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
