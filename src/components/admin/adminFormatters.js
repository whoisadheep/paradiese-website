import { formatInr } from '../../lib/commerce/money';

export function formatAdminDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function paiseToRupeesInput(paise) {
  if (typeof paise !== 'number' || !Number.isFinite(paise)) return '0';
  const rupees = paise / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
}

export function rupeesInputToPaise(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}

export function normalizeIndianWhatsapp(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

export function sanitizeCsvCell(value) {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function getOrderCustomerView(order) {
  const json = order?.shippingAddressJson || {};
  const addressLine = [json.line1, json.line2].filter(Boolean).join(', ') || order?.shippingAddress || '';
  return {
    fullName: json.fullName || order?.shippingName || 'Customer',
    phone: json.phone || order?.shippingPhone || '',
    addressLine,
    city: json.city || order?.shippingState || 'India',
    state: json.state || order?.shippingState || '',
    pincode: json.pincode || order?.shippingPincode || '',
  };
}

export function buildOrdersCsv(orders) {
  const headers = [
    'Order Number',
    'Created At',
    'Customer',
    'Phone',
    'Address / City',
    'State',
    'PIN',
    'Payment Method',
    'Payment Status',
    'Fulfillment Status',
    'Courier',
    'Tracking Number',
    'Total (INR)',
    'Items Summary',
  ];

  const rows = orders.map((order) => {
    const addr = getOrderCustomerView(order);
    const itemsText = (order.items || [])
      .map((i) => `${i.productName}${i.variantLabel ? ` (${i.variantLabel})` : ''} x${i.quantity}`)
      .join('; ');
    return [
      order.orderNumber,
      order.createdAt ? new Date(order.createdAt).toISOString() : '',
      addr.fullName,
      addr.phone,
      addr.addressLine || addr.city,
      addr.state,
      addr.pincode,
      order.paymentMethod,
      order.paymentStatus,
      order.fulfillmentStatus,
      order.courierName || '',
      order.trackingNumber || '',
      (Number(order.totalPaise || 0) / 100).toFixed(2),
      itemsText,
    ]
      .map(sanitizeCsvCell)
      .join(',');
  });

  return [headers.map(sanitizeCsvCell).join(','), ...rows].join('\n');
}

export function badgeStyleForPayment(status) {
  switch (status) {
    case 'PAID':
      return 'bg-leaf/15 text-forest border-leaf/30';
    case 'COD_CONFIRMED':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'FAILED':
      return 'bg-red-100 text-red-800 border-red-300';
    default:
      return 'bg-cream text-muted border-forest/15';
  }
}

export function badgeStyleForFulfillment(status) {
  switch (status) {
    case 'DELIVERED':
      return 'bg-forest text-cream border-forest';
    case 'SHIPPED':
      return 'bg-sky-100 text-sky-900 border-sky-300';
    case 'PACKED':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'CANCELLED':
      return 'bg-red-100 text-red-800 border-red-300';
    default:
      return 'bg-cream text-dark border-forest/20';
  }
}

export function badgeStyleForB2b(status) {
  switch (status) {
    case 'WON':
      return 'bg-leaf/20 text-forest border-leaf/40';
    case 'QUOTED':
      return 'bg-sky-100 text-sky-900 border-sky-300';
    case 'CONTACTED':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'CLOSED':
      return 'bg-cream text-muted border-forest/15';
    default:
      return 'bg-forest text-gold border-forest';
  }
}

export function toDateInputValue(isoOrDate) {
  if (!isoOrDate) return '';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function addMonthsDateInput(months = 12, baseDate = new Date()) {
  const next = new Date(baseDate);
  next.setMonth(next.getMonth() + Math.max(1, Number(months) || 12));
  return next.toISOString().slice(0, 10);
}

export function makeFreshBatchCode(sku, date = new Date()) {
  const yy = String(date.getUTCFullYear()).slice(-2);
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const shortSku = String(sku || 'PRD')
    .replace(/^PRD-/, '')
    .replace(/[^A-Z0-9-]/gi, '')
    .toUpperCase()
    .slice(0, 12);
  return `BHI-${yy}${mm}-${shortSku}`;
}

export function getBatchExpiryStatus(expiresAtInput, nowMs = Date.now()) {
  if (!expiresAtInput) {
    return { status: 'unknown', label: 'No Expiry Set', daysLeft: null, tone: 'muted' };
  }
  const expDate = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(expiresAtInput) ? `${expiresAtInput}T23:59:59Z` : expiresAtInput
  );
  const expMs = expDate.getTime();
  if (!Number.isFinite(expMs)) {
    return { status: 'unknown', label: 'No Expiry Set', daysLeft: null, tone: 'muted' };
  }

  const daysLeft = Math.ceil((expMs - nowMs) / (24 * 60 * 60 * 1000));
  if (daysLeft <= 0) {
    return { status: 'expired', label: 'Expired', daysLeft, tone: 'danger' };
  }
  if (daysLeft <= 45) {
    return { status: 'expiring_soon', label: `Expires ${daysLeft}d`, daysLeft, tone: 'warn' };
  }
  return { status: 'healthy', label: `Fresh (${daysLeft}d)`, daysLeft, tone: 'ok' };
}

export { formatInr };
