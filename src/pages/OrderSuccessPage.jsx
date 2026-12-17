import { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MessageCircle,
  Package,
} from 'lucide-react';
import { brandInfo } from '../data/products';
import { useStore } from '../context/StoreContext';
import { usePageSeo } from '../hooks/usePageSeo';
import { formatInr } from '../lib/commerce/money';

function readOrderReceiptSession(orderNumber) {
  if (typeof window === 'undefined' || !window.sessionStorage || !orderNumber) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(`paradiese_last_order_${orderNumber}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function formatPaymentLabel(order) {
  if (!order) return 'Status Pending Lookup';
  if (order.paymentMethod === 'COD') return 'Cash on Delivery';
  if (order.paymentStatus === 'PAID') return 'Paid Online (Razorpay)';
  if (order.paymentStatus === 'PENDING_VERIFICATION') {
    return 'Payment Received — Verifying Confirmation';
  }
  if (order.paymentStatus === 'FAILED') return 'Payment Failed / Cancelled';
  return 'Awaiting Payment Confirmation';
}

export default function OrderSuccessPage() {
  const { orderNumber } = useParams();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const { settings } = useStore();
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;
  const initialReceipt = state?.order ? state : readOrderReceiptSession(orderNumber);
  const urlToken = searchParams.get('token') || initialReceipt?.order?.receiptToken || '';

  const [fetchedOrder, setFetchedOrder] = useState(initialReceipt?.order || null);
  const [loading, setLoading] = useState(!initialReceipt?.order);
  const [notFound, setNotFound] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const address = initialReceipt?.address || null;
  const order = initialReceipt?.order || fetchedOrder;

  usePageSeo({
    title: `Order ${orderNumber} | PARADIESE — Sundry Crunchy`,
    description: 'Private order confirmation and dispatch tracking for Paradiese Sundry Crunchy.',
    path: `/orders/${orderNumber}`,
    noindex: true,
  });

  useEffect(() => {
    if (initialReceipt?.order || !orderNumber) {
      return undefined;
    }

    let cancelled = false;
    const endpoint = urlToken
      ? `/api/orders/${encodeURIComponent(orderNumber)}?token=${encodeURIComponent(urlToken)}`
      : `/api/orders/${encodeURIComponent(orderNumber)}`;

    fetch(endpoint)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;

        if (res.status === 401 || data?.requiresVerification) {
          setNeedsVerification(true);
          return;
        }
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        if (data?.order) {
          setFetchedOrder(data.order);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!cancelled) setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderNumber, urlToken, initialReceipt?.order]);

  const handleVerifyOrder = async (e) => {
    e.preventDefault();
    const clean = verifyInput.replace(/\D/g, '');
    if (clean.length !== 4 && clean.length !== 6) {
      setVerifyError('Enter the 6-digit delivery PIN code or last 4 digits of your mobile number.');
      return;
    }

    setVerifyError('');
    setVerifying(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}?verify=${encodeURIComponent(clean)}`
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.order) {
        setVerifyError(
          data?.error || 'Details did not match. Check your PIN code or mobile last 4 digits.'
        );
        return;
      }
      setFetchedOrder(data.order);
      setNeedsVerification(false);
      setNotFound(false);
    } catch {
      setVerifyError('Network error while checking your order. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const whatsappTrackUrl = `https://wa.me/${supportWhatsapp}?text=${encodeURIComponent(
    `Hello Paradiese, please share status updates for order ${orderNumber}.`
  )}`;

  if (loading) {
    return (
      <section className="pt-32 pb-24 px-4 text-center max-w-xl mx-auto min-h-[70vh]">
        <div className="rounded-3xl bg-cream/55 border border-forest/15 p-10">
          <Clock size={32} className="mx-auto text-forest mb-3 animate-pulse" />
          <p className="text-sm font-medium text-dark">Loading order details...</p>
        </div>
      </section>
    );
  }

  if (needsVerification && !order) {
    return (
      <section className="pt-32 pb-24 px-4 max-w-lg mx-auto min-h-[70vh]">
        <div className="rounded-3xl bg-cream/55 border border-forest/15 p-7 sm:p-9 text-center shadow-sm">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-forest/10 border border-forest/15 flex items-center justify-center text-forest mb-4">
            <Lock size={22} />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-dark">
            Verify Order Access
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-2 leading-relaxed">
            For buyer privacy, enter the <strong>6-digit delivery PIN code</strong> or the{' '}
            <strong>last 4 digits of your mobile number</strong> to view status for{' '}
            <strong className="font-mono text-forest">{orderNumber}</strong>.
          </p>

          <form onSubmit={handleVerifyOrder} className="mt-6 space-y-3 text-left">
            <div>
              <label
                htmlFor="ord-verify-input"
                className="block text-xs font-semibold text-dark/85 mb-1"
              >
                Delivery PIN (6 digits) or Mobile Last 4 Digits
              </label>
              <input
                id="ord-verify-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={verifyInput}
                onChange={(e) => {
                  setVerifyInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (verifyError) setVerifyError('');
                }}
                placeholder="e.g. 421302 or 9133"
                className="w-full rounded-xl border border-forest/20 bg-ivory px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-forest"
              />
              {verifyError && <p className="text-xs text-red-600 mt-1.5">{verifyError}</p>}
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="w-full rounded-full bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream py-3 text-sm font-semibold transition-colors cursor-pointer"
            >
              {verifying ? 'Verifying…' : 'View Order Status'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  if (notFound && !order) {
    return (
      <section className="pt-32 pb-24 px-4 text-center max-w-xl mx-auto min-h-[70vh]">
        <div className="rounded-3xl bg-cream/55 border border-forest/15 p-8 sm:p-10">
          <AlertCircle size={34} className="mx-auto text-amber-600 mb-3" />
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-dark">
            Order record unavailable
          </h1>
          <p className="text-sm text-muted mt-2">
            We couldn&apos;t load summary details for <strong>{orderNumber}</strong> in this browser
            session. Message our Bhiwandi dispatch desk on WhatsApp with your reference if you
            completed a payment.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={whatsappTrackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] text-white px-6 py-3 text-sm font-semibold"
            >
              <MessageCircle size={17} />
              Check on WhatsApp
            </a>
            <Link
              to="/shop"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-forest text-cream px-6 py-3 text-sm font-semibold"
            >
              Browse Shop
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const isPendingVerify = order?.paymentStatus === 'PENDING_VERIFICATION';

  return (
    <section className="pt-28 sm:pt-36 pb-24 bg-ivory min-h-[75vh] px-4">
      <div className="mx-auto max-w-2xl rounded-3xl bg-cream/55 border border-forest/15 p-7 sm:p-10 text-center shadow-sm">
        <div
          className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-5 ${
            isPendingVerify ? 'bg-amber-100 text-amber-700' : 'bg-leaf/15 text-forest'
          }`}
        >
          {isPendingVerify ? <Clock size={34} /> : <CheckCircle2 size={36} />}
        </div>

        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-leaf">
          {isPendingVerify ? 'Verification In Progress' : 'Order Confirmed'}
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-dark mt-2">
          {isPendingVerify ? 'Payment received — confirming receipt' : 'Thank you for your order!'}
        </h1>
        <p className="text-sm text-muted mt-2">
          {isPendingVerify
            ? 'Your Razorpay transaction is syncing with our server. Keep this order reference handy.'
            : 'Your fresh pouches will be packed and dispatched within 24–48 business hours from our Bhiwandi hub.'}
        </p>

        <div className="mt-7 rounded-2xl bg-ivory border border-cream p-5 text-left space-y-2.5 text-xs sm:text-sm">
          <div className="flex justify-between">
            <span className="text-muted">Order Reference</span>
            <strong className="text-forest">{orderNumber}</strong>
          </div>
          {order?.paymentId && (
            <div className="flex justify-between">
              <span className="text-muted">Razorpay Payment ID</span>
              <span className="font-medium text-dark">{order.paymentId}</span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span className="text-muted">Payment Mode</span>
            <span className="font-medium text-dark text-right">{formatPaymentLabel(order)}</span>
          </div>
          {order?.fulfillmentStatus && (
            <div className="flex justify-between gap-4">
              <span className="text-muted">Dispatch Status</span>
              <span className="font-medium text-dark text-right">{order.fulfillmentStatus}</span>
            </div>
          )}
          {order?.trackingNumber && (
            <div className="flex justify-between gap-4">
              <span className="text-muted">Courier Tracking</span>
              <span className="font-mono font-semibold text-forest text-right">
                {[order.courierName, order.trackingNumber].filter(Boolean).join(' • ')}
              </span>
            </div>
          )}
          {typeof order?.totals?.totalPaise === 'number' && (
            <div className="flex justify-between pt-2 border-t border-cream">
              <span className="font-semibold text-dark">Total Amount</span>
              <strong className="text-forest">{formatInr(order.totals.totalPaise)}</strong>
            </div>
          )}
          {address && (
            <div className="pt-2 border-t border-cream text-xs text-muted">
              <strong className="text-dark block mb-0.5">Shipping To:</strong>
              {address.fullName} ({address.phone}) —{' '}
              {[address.line1, address.line2, address.city, address.state, address.pincode]
                .filter(Boolean)
                .join(', ')}
            </div>
          )}
          {!address && order?.shippingState && (
            <div className="flex justify-between pt-2 border-t border-cream">
              <span className="text-muted">Delivery State</span>
              <span className="font-medium text-dark">{order.shippingState}</span>
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
          <a
            href={whatsappTrackUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#25D366] hover:bg-[#20BA5A] text-white px-6 py-3 text-sm font-semibold transition-colors"
          >
            <MessageCircle size={17} />
            Get WhatsApp Tracking Alerts
          </a>

          <Link
            to="/shop"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-forest hover:bg-forest-deep text-cream px-6 py-3 text-sm font-semibold transition-colors"
          >
            <Package size={17} />
            Continue Shopping
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
