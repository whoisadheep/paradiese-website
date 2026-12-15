import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  MessageCircle,
  Package,
  Save,
  Search,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import {
  badgeStyleForFulfillment,
  badgeStyleForPayment,
  buildOrdersCsv,
  formatAdminDate,
  formatInr,
  getOrderCustomerView,
  normalizeIndianWhatsapp,
} from './adminFormatters';

const FULFILLMENT_OPTIONS = ['UNFULFILLED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];
const PAYMENT_OPTIONS = ['PENDING', 'PAID', 'COD_CONFIRMED', 'FAILED'];

function OrderCard({ order, onSaveOrder }) {
  const [expanded, setExpanded] = useState(order.fulfillmentStatus === 'UNFULFILLED');
  const [fulfillmentStatus, setFulfillmentStatus] = useState(order.fulfillmentStatus || 'UNFULFILLED');
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus || 'PENDING');
  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [adminNotes, setAdminNotes] = useState(order.adminNotes || '');
  const [saving, setSaving] = useState(false);

  const addr = getOrderCustomerView(order);
  const waPhone = normalizeIndianWhatsapp(addr.phone);
  const trackingMessage = encodeURIComponent(
    `Hello ${addr.fullName || 'Customer'}, update from Paradiese Sundry Crunchy for Order ${order.orderNumber}:\n` +
      `Status: ${fulfillmentStatus}` +
      `${courierName ? `\nCourier: ${courierName}` : ''}` +
      `${trackingNumber ? `\nTracking ID: ${trackingNumber}` : ''}\n` +
      `Thank you for shopping with us!`
  );

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveOrder({
        target: 'order',
        orderNumber: order.orderNumber,
        fulfillmentStatus,
        paymentStatus,
        courierName: courierName.trim(),
        trackingNumber: trackingNumber.trim(),
        adminNotes: adminNotes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl bg-ivory border border-forest/12 shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left hover:bg-cream/35 transition-colors cursor-pointer"
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-bold text-forest">{order.orderNumber}</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyleForFulfillment(
                order.fulfillmentStatus
              )}`}
            >
              {order.fulfillmentStatus}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyleForPayment(
                order.paymentStatus
              )}`}
            >
              {order.paymentMethod} • {order.paymentStatus}
            </span>
          </div>
          <p className="text-xs text-muted truncate">
            <strong className="text-dark">{addr.fullName || 'Customer'}</strong> ({addr.city || '—'},{' '}
            {addr.state || '—'}) • {formatAdminDate(order.createdAt)}
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-right">
            <div className="text-sm sm:text-base font-bold text-forest tabular-nums">
              {formatInr(order.totalPaise || 0)}
            </div>
            <div className="text-[11px] text-muted">
              {(order.items || []).length} {(order.items || []).length === 1 ? 'line' : 'lines'}
            </div>
          </div>
          {expanded ? (
            <ChevronUp size={18} className="text-muted shrink-0" />
          ) : (
            <ChevronDown size={18} className="text-muted shrink-0" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-cream px-4 sm:px-5 py-4 bg-cream/25 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Items & Tax */}
            <div className="lg:col-span-7 rounded-xl bg-ivory border border-forest/10 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest">
                <Package size={14} />
                <span>Order Items &amp; GST Summary</span>
              </div>
              <div className="divide-y divide-cream text-xs">
                {(order.items || []).map((item) => (
                  <div key={item.id || item.sku} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-dark truncate">{item.productName}</div>
                      <div className="text-[11px] text-muted">
                        {item.variantLabel ? `${item.variantLabel} × ` : 'Qty '}
                        {item.quantity} • SKU {item.sku} • HSN {item.hsnCode}
                      </div>
                    </div>
                    <div className="font-bold text-forest tabular-nums shrink-0">
                      {formatInr(
                        item.lineTotalPaise ??
                          item.totalPaise ??
                          (item.unitPricePaise || 0) * item.quantity
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-cream pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-muted">
                <div>
                  Taxable: <strong className="text-dark">{formatInr(order.subtotalPaise || 0)}</strong>
                </div>
                <div>
                  Tax:{' '}
                  <strong className="text-dark">
                    {order.igstPaise > 0
                      ? `IGST ${formatInr(order.igstPaise)}`
                      : `C+S GST ${formatInr((order.cgstPaise || 0) + (order.sgstPaise || 0))}`}
                  </strong>
                </div>
                <div>
                  Shipping:{' '}
                  <strong className="text-dark">
                    {order.shippingPaise === 0 ? 'FREE' : formatInr(order.shippingPaise || 0)}
                  </strong>
                </div>
                <div>
                  Grand: <strong className="text-forest">{formatInr(order.totalPaise || 0)}</strong>
                </div>
              </div>
              {order.razorpayPaymentId && (
                <p className="text-[11px] font-mono text-muted pt-1 break-all">
                  Razorpay: {order.razorpayPaymentId}
                </p>
              )}
            </div>

            {/* Shipping Destination */}
            <div className="lg:col-span-5 rounded-xl bg-ivory border border-forest/10 p-3.5 text-xs space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-forest">
                <Truck size={14} />
                <span>Delivery Address</span>
              </div>
              <p className="font-semibold text-dark">{addr.fullName}</p>
              <p className="text-muted">Mobile: {addr.phone || '—'}</p>
              <p className="text-dark/90">{addr.addressLine}</p>
              <p className="font-medium text-forest">
                {[addr.city, addr.state].filter(Boolean).join(', ')}
                {addr.pincode ? ` — ${addr.pincode}` : ''}
              </p>
              {waPhone && (
                <a
                  href={`https://wa.me/${waPhone}?text=${trackingMessage}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 text-forest border border-[#25D366]/40 px-3 py-1.5 text-[11px] font-semibold transition-colors"
                >
                  <MessageCircle size={13} className="text-[#169C46]" />
                  Send WhatsApp Tracking Update
                </a>
              )}
            </div>
          </div>

          {/* Fulfillment Edit Form */}
          <form
            onSubmit={handleSave}
            className="rounded-xl bg-ivory border border-forest/10 p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-dark/80 mb-1">
                Dispatch Status
              </label>
              <select
                value={fulfillmentStatus}
                onChange={(e) => setFulfillmentStatus(e.target.value)}
                className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs font-medium text-dark focus:outline-none focus:border-forest"
              >
                {FULFILLMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-dark/80 mb-1">
                Payment Status
              </label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
                className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs font-medium text-dark focus:outline-none focus:border-forest"
              >
                {PAYMENT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-dark/80 mb-1">
                Courier Partner
              </label>
              <input
                type="text"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="e.g. Delhivery"
                className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-dark/80 mb-1">
                Tracking / AWB #
              </label>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="AWB123456789"
                className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-dark/80 mb-1">
                Internal Note
              </label>
              <input
                type="text"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                placeholder="Packed with tamper seal"
                className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Save size={14} />
              {saving ? 'Saving...' : 'Save Update'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPanel({ orders, onSaveOrder }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'ALL' && order.fulfillmentStatus !== statusFilter) return false;
      if (!q) return true;
      const addr = getOrderCustomerView(order);
      const hay = `${order.orderNumber} ${addr.fullName} ${addr.phone} ${addr.addressLine} ${
        addr.city
      } ${addr.state} ${addr.pincode} ${order.trackingNumber || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [orders, search, statusFilter]);

  const handleExportCsv = () => {
    const csv = buildOrdersCsv(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `paradiese-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="rounded-2xl bg-cream/55 border border-forest/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search order #, name, city, phone, AWB..."
              aria-label="Search orders"
              className="w-full rounded-xl border border-forest/15 bg-ivory pl-9 pr-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['ALL', ...FULFILLMENT_OPTIONS].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-forest text-cream border-forest'
                    : 'bg-ivory text-dark/75 border-forest/15 hover:bg-cream'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-ivory hover:bg-forest hover:text-cream disabled:opacity-50 border border-forest/20 px-4 py-2 text-xs font-semibold text-forest transition-colors cursor-pointer shrink-0"
        >
          <Download size={14} />
          Export CSV ({filtered.length})
        </button>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-3xl bg-cream/40 border border-forest/12 px-6 py-12 text-center space-y-3 max-w-2xl mx-auto">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-ivory border border-forest/15 flex items-center justify-center text-forest shadow-2xs">
            <ShoppingBag size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif text-2xl font-bold text-dark">No Customer Orders Yet</h3>
            <p className="text-xs sm:text-sm text-muted max-w-md mx-auto leading-relaxed">
              Your store is starting fresh! Live Prepaid Razorpay and Cash on Delivery orders will appear here with full GST details, AWB tracking, and 1-click WhatsApp updates.
            </p>
          </div>
          <div className="pt-1 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 rounded-full bg-forest hover:bg-forest-deep text-cream px-5 py-2.5 text-xs font-semibold transition-colors"
            >
              <span>Preview Live Storefront</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-cream/40 border border-forest/10 p-10 text-center space-y-3">
          <p className="text-sm font-medium text-dark">
            No customer orders match your current search or status filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-ivory hover:bg-cream px-4 py-1.5 text-xs font-semibold text-forest cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <OrderCard key={order.orderNumber} order={order} onSaveOrder={onSaveOrder} />
          ))}
        </div>
      )}
    </div>
  );
}
