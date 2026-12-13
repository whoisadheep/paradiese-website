import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageCircle,
  Package,
} from 'lucide-react';
import { brandInfo } from '../data/products';
import { useStore } from '../context/StoreContext';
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
  const { settings } = useStore();
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;
  const initialReceipt = state?.order ? state : readOrderReceiptSession(orderNumber);

  const [fetchedOrder, setFetchedOrder] = useState(initialReceipt?.order || null);
  const [loading, setLoading] = useState(!initialReceipt?.order);
  const [notFound, setNotFound] = useState(false);

  const address = initialReceipt?.address || null;
  const order = initialReceipt?.order || fetchedOrder;

  useEffect(() => {
    document.title = `Order ${orderNumber} | PARADIESE — Sundry Crunchy`;
    return () => {
      document.title = 'PARADIESE — Sundry Crunchy | Taste Never Ends';
    };
  }, [orderNumber]);

  useEffect(() => {
    if (initialReceipt?.order || !orderNumber) {
      return undefined;
    }

    let cancelled = false;
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}`)
      .then(async (res) => {
        if (!res.ok) {
          if (!cancelled) setNotFound(true);
          return;
        }
        const data = await res.json().catch(() => null);
        if (!cancelled && data?.order) {
          setFetchedOrder(data.order);
        } else if (!cancelled) {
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
  }, [orderNumber, initialReceipt?.order]);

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
