import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Package, ArrowRight } from 'lucide-react';
import { brandInfo } from '../data/products';
import { formatInr } from '../lib/commerce/money';

export default function OrderSuccessPage() {
  const { orderNumber } = useParams();
  const { state } = useLocation();
  const order = state?.order;
  const address = state?.address;

  useEffect(() => {
    document.title = `Order ${orderNumber} Confirmed | PARADIESE — Sundry Crunchy`;
    return () => {
      document.title = 'PARADIESE — Sundry Crunchy | Taste Never Ends';
    };
  }, [orderNumber]);

  const whatsappTrackUrl = `https://wa.me/${brandInfo.whatsapp}?text=${encodeURIComponent(
    `Hello Paradiese, I just placed order ${orderNumber}. Please send shipping tracking updates to this number.`
  )}`;

  return (
    <section className="pt-28 sm:pt-36 pb-24 bg-ivory min-h-[75vh] px-4">
      <div className="mx-auto max-w-2xl rounded-3xl bg-cream/55 border border-forest/15 p-7 sm:p-10 text-center shadow-sm">
        <div className="w-16 h-16 mx-auto rounded-full bg-leaf/15 text-forest flex items-center justify-center mb-5">
          <CheckCircle2 size={36} />
        </div>

        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-leaf">
          Order Confirmed
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-dark mt-2">
          Thank you for your order!
        </h1>
        <p className="text-sm text-muted mt-2">
          Your fresh pouches will be packed and dispatched within 24–48 business hours from our Bhiwandi hub.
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
          <div className="flex justify-between">
            <span className="text-muted">Payment Mode</span>
            <span className="font-medium text-dark">
              {order?.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid Online (Razorpay)'}
            </span>
          </div>
          {order?.totals?.totalPaise && (
            <div className="flex justify-between pt-2 border-t border-cream">
              <span className="font-semibold text-dark">Total Amount</span>
              <strong className="text-forest">{formatInr(order.totals.totalPaise)}</strong>
            </div>
          )}
          {address && (
            <div className="pt-2 border-t border-cream text-xs text-muted">
              <strong className="text-dark block mb-0.5">Shipping To:</strong>
              {address.fullName} ({address.phone}) — {address.line1}, {address.city}, {address.state}{' '}
              {address.pincode}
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
