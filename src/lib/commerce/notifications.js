import { and, eq, isNull } from 'drizzle-orm';
import { brandInfo } from '../../data/products.js';
import { orderItemsTable, ordersTable, storeSettingsTable } from '../../db/schema.js';
import { formatInr } from './money.js';

const DEFAULT_APP_URL = 'https://www.paradiesesundrycrunchy.com';
const ALERT_TIMEOUT_MS = 5000;

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function normalizeIndianPhoneDigits(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function getAppBaseUrl() {
  const url = process.env.VITE_APP_URL || DEFAULT_APP_URL;
  return url.replace(/\/+$/, '');
}

export function getNotificationCapabilities() {
  const telegramConfigured = Boolean(
    process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID
  );
  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  return {
    telegramConfigured,
    emailConfigured,
    anyConfigured: telegramConfigured || emailConfigured,
    alertEmailTo: process.env.ALERT_EMAIL_TO || brandInfo.email,
  };
}

async function postJsonWithTimeout(url, options) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ALERT_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

async function sendTelegramMessage({ htmlText, inlineButtons = [] }) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const rawChatIds = process.env.TELEGRAM_CHAT_ID || '';
  const chatIds = rawChatIds
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (!botToken || chatIds.length === 0) {
    return { channel: 'telegram', skipped: true, ok: false };
  }

  const endpoint = `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`;
  const results = [];

  for (const chatId of chatIds) {
    try {
      const payload = {
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      };
      if (inlineButtons.length > 0) {
        payload.reply_markup = { inline_keyboard: [inlineButtons] };
      }
      const res = await postJsonWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      results.push({
        chatId,
        ok: Boolean(res.ok && res.data?.ok !== false),
        error: res.ok ? null : res.data?.description || `HTTP ${res.status}`,
      });
    } catch (err) {
      results.push({
        chatId,
        ok: false,
        error: err?.message || 'Telegram request failed',
      });
    }
  }

  return {
    channel: 'telegram',
    skipped: false,
    ok: results.every((r) => r.ok),
    details: results,
  };
}

async function resolveDefaultAlertEmail(db) {
  if (process.env.ALERT_EMAIL_TO) {
    return process.env.ALERT_EMAIL_TO.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (db) {
    try {
      const rows = await db
        .select({ supportEmail: storeSettingsTable.supportEmail })
        .from(storeSettingsTable)
        .where(eq(storeSettingsTable.id, 'default'))
        .limit(1);
      if (rows[0]?.supportEmail) return [rows[0].supportEmail];
    } catch {
      // Fallback cleanly to brandInfo.email
    }
  }
  return [brandInfo.email];
}

async function sendResendEmail({ db, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { channel: 'email', skipped: true, ok: false };
  }

  const to = await resolveDefaultAlertEmail(db);
  const from = process.env.ALERT_EMAIL_FROM || 'Paradiese Orders <onboarding@resend.dev>';

  try {
    const res = await postJsonWithTimeout('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ from, to, subject, html }),
    });
    return {
      channel: 'email',
      skipped: false,
      ok: Boolean(res.ok),
      to,
      error: res.ok ? null : res.data?.message || `HTTP ${res.status}`,
    };
  } catch (err) {
    return {
      channel: 'email',
      skipped: false,
      ok: false,
      to,
      error: err?.message || 'Resend request failed',
    };
  }
}

export function formatOrderAlertPayloads(order) {
  const appUrl = getAppBaseUrl();
  const waPhone = normalizeIndianPhoneDigits(order.shippingPhone);
  const totalFormatted = formatInr(order.totalPaise || 0);
  const isPaid = order.paymentMethod === 'PREPAID' || order.paymentStatus === 'PAID';
  const payBadge = isPaid ? '💰 PREPAID PAID' : '💵 CASH ON DELIVERY';

  const waOrderText = encodeURIComponent(
    `Hello ${order.shippingName || 'Customer'}, thank you for ordering from Paradiese Sundry Crunchy! We have received your order ${order.orderNumber} (${totalFormatted}) and are preparing it for dispatch.`
  );
  const waHref = waPhone ? `https://wa.me/${waPhone}?text=${waOrderText}` : null;

  const itemsList = (order.items || []).slice(0, 15);
  const telegramItems = itemsList
    .map(
      (i) =>
        `• ${escapeHtml(i.productName)} × ${i.quantity} — ${escapeHtml(
          formatInr(i.totalPaise ?? i.lineTotalPaise ?? (i.unitPricePaise || 0) * i.quantity)
        )}`
    )
    .join('\n');

  const htmlText = [
    `<b>🛒 New Order: ${escapeHtml(order.orderNumber)}</b>`,
    `${payBadge} • <b>${escapeHtml(totalFormatted)}</b>`,
    '',
    `<b>Customer:</b> ${escapeHtml(order.shippingName)}`,
    `<b>Phone:</b> ${escapeHtml(order.shippingPhone)}`,
    `<b>Address:</b> ${escapeHtml(order.shippingAddress)}`,
    '',
    `<b>Items:</b>`,
    telegramItems || '• See Admin panel for items',
  ].join('\n');

  const inlineButtons = [];
  if (waHref) {
    inlineButtons.push({ text: '📱 WhatsApp Customer', url: waHref });
  }
  inlineButtons.push({ text: '📦 Open Admin', url: `${appUrl}/admin` });

  const emailItemsRows = itemsList
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px 0;border-bottom:1px solid #ede6d6;">${escapeHtml(i.productName)}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #ede6d6;text-align:center;">${i.quantity}</td>
          <td style="padding:8px 0;border-bottom:1px solid #ede6d6;text-align:right;font-weight:600;">${escapeHtml(
            formatInr(i.totalPaise ?? i.lineTotalPaise ?? (i.unitPricePaise || 0) * i.quantity)
          )}</td>
        </tr>`
    )
    .join('');

  const emailHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;background:#FFFDF7;border:1px solid #E5DEC9;border-radius:16px;padding:24px;color:#1A241E;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#4C7C3C;text-transform:uppercase;letter-spacing:1.2px;">Paradiese Store Alert</p>
      <h2 style="margin:0 0 12px;font-size:22px;color:#123F2A;">New Order ${escapeHtml(order.orderNumber)}</h2>
      <p style="margin:0 0 18px;font-size:14px;">
        <strong>Status:</strong> ${escapeHtml(order.paymentMethod)} (${escapeHtml(order.paymentStatus)}) &nbsp;|&nbsp;
        <strong>Total:</strong> <span style="color:#123F2A;font-weight:700;">${escapeHtml(totalFormatted)}</span>
      </p>
      <div style="background:#F8F4E9;border-radius:12px;padding:14px 16px;margin-bottom:18px;font-size:13px;line-height:1.5;">
        <div><strong>Customer:</strong> ${escapeHtml(order.shippingName)}</div>
        <div><strong>Mobile:</strong> ${escapeHtml(order.shippingPhone)}</div>
        <div><strong>Delivery:</strong> ${escapeHtml(order.shippingAddress)}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
        <thead>
          <tr style="border-bottom:2px solid #123F2A;text-align:left;color:#5A665F;font-size:11px;text-transform:uppercase;">
            <th style="padding-bottom:6px;">Item</th>
            <th style="padding-bottom:6px;text-align:center;">Qty</th>
            <th style="padding-bottom:6px;text-align:right;">Total</th>
          </tr>
        </thead>
        <tbody>${emailItemsRows}</tbody>
      </table>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${
          waHref
            ? `<a href="${escapeHtml(waHref)}" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:999px;">WhatsApp Customer</a>`
            : ''
        }
        <a href="${escapeHtml(appUrl)}/admin" style="display:inline-block;background:#123F2A;color:#FFFDF7;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:999px;">Open Admin Panel</a>
      </div>
    </div>
  `;

  return {
    telegram: { htmlText, inlineButtons },
    email: {
      subject: `[Paradiese] New ${order.paymentMethod} Order ${order.orderNumber} — ${totalFormatted}`,
      html: emailHtml,
    },
  };
}

export async function sendOrderConfirmedAlerts({ db = null, order }) {
  if (!order) return [];
  const caps = getNotificationCapabilities();
  if (!caps.anyConfigured) return [];

  const { telegram, email } = formatOrderAlertPayloads(order);
  const deliveries = await Promise.all([
    sendTelegramMessage(telegram),
    sendResendEmail({ db, ...email }),
  ]);
  return deliveries.filter((d) => !d.skipped);
}

/**
 * Atomically claims notification lock on Postgres `orders.notified_at` so
 * verify.js and webhooks/razorpay.js never fire duplicate alerts for one PREPAID order.
 */
export async function claimAndNotifyPrepaidOrder(db, { orderNumber, razorpayOrderId } = {}) {
  const caps = getNotificationCapabilities();
  if (!caps.anyConfigured || !db) return { claimed: false, deliveries: [] };

  try {
    const condition = orderNumber
      ? and(eq(ordersTable.orderNumber, orderNumber), isNull(ordersTable.notifiedAt))
      : razorpayOrderId
        ? and(eq(ordersTable.razorpayOrderId, razorpayOrderId), isNull(ordersTable.notifiedAt))
        : null;
    if (!condition) return { claimed: false, deliveries: [] };

    const [claimed] = await db
      .update(ordersTable)
      .set({ notifiedAt: new Date() })
      .where(condition)
      .returning();

    if (!claimed) return { claimed: false, deliveries: [] };

    const items = await db
      .select()
      .from(orderItemsTable)
      .where(eq(orderItemsTable.orderId, claimed.id));

    const deliveries = await sendOrderConfirmedAlerts({
      db,
      order: {
        orderNumber: claimed.orderNumber,
        shippingName: claimed.shippingName,
        shippingPhone: claimed.shippingPhone,
        shippingAddress: claimed.shippingAddress,
        paymentMethod: claimed.paymentMethod,
        paymentStatus: claimed.paymentStatus,
        totalPaise: claimed.totalPaise,
        items,
      },
    });
    return { claimed: true, deliveries };
  } catch (err) {
    console.warn('[notifications] Non-fatal prepaid order alert failure:', err?.message || err);
    return { claimed: false, deliveries: [] };
  }
}

export async function sendB2BLeadAlerts({ db = null, enquiry }) {
  if (!enquiry) return [];
  const caps = getNotificationCapabilities();
  if (!caps.anyConfigured) return [];

  const appUrl = getAppBaseUrl();
  const waPhone = normalizeIndianPhoneDigits(enquiry.phone);
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
        `Hello ${enquiry.contactName}, thank you for contacting Paradiese Sundry Crunchy regarding bulk supply (${enquiry.estimatedMonthlyKg} kg/mo).`
      )}`
    : null;

  const htmlText = [
    `<b>🏢 New B2B Wholesale Enquiry</b>`,
    `<b>Business:</b> ${escapeHtml(enquiry.businessName)}`,
    `<b>Contact:</b> ${escapeHtml(enquiry.contactName)} (${escapeHtml(enquiry.phone)})`,
    `<b>Email:</b> ${escapeHtml(enquiry.email)}`,
    `<b>Requirement:</b> ${escapeHtml(enquiry.productInterest)}`,
    `<b>Volume:</b> ${escapeHtml(String(enquiry.estimatedMonthlyKg))} kg/month`,
  ].join('\n');

  const inlineButtons = [];
  if (waHref) inlineButtons.push({ text: '📱 WhatsApp Lead', url: waHref });
  inlineButtons.push({ text: '📋 View in Admin', url: `${appUrl}/admin` });

  const emailHtml = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;background:#FFFDF7;border:1px solid #E5DEC9;border-radius:16px;padding:24px;color:#1A241E;">
      <p style="margin:0 0 6px;font-size:12px;font-weight:700;color:#4C7C3C;text-transform:uppercase;">Paradiese B2B Lead</p>
      <h2 style="margin:0 0 14px;font-size:20px;color:#123F2A;">${escapeHtml(enquiry.businessName)}</h2>
      <div style="background:#F8F4E9;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.6;margin-bottom:18px;">
        <div><strong>Contact:</strong> ${escapeHtml(enquiry.contactName)} (${escapeHtml(enquiry.phone)})</div>
        <div><strong>Email:</strong> ${escapeHtml(enquiry.email)}</div>
        <div><strong>Products:</strong> ${escapeHtml(enquiry.productInterest)}</div>
        <div><strong>Est. Volume:</strong> ${escapeHtml(String(enquiry.estimatedMonthlyKg))} kg/month</div>
        ${enquiry.notes ? `<div><strong>Notes:</strong> ${escapeHtml(enquiry.notes)}</div>` : ''}
      </div>
      ${
        waHref
          ? `<a href="${escapeHtml(waHref)}" style="display:inline-block;background:#25D366;color:#fff;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:999px;margin-right:8px;">WhatsApp Lead</a>`
          : ''
      }
      <a href="${escapeHtml(appUrl)}/admin" style="display:inline-block;background:#123F2A;color:#FFFDF7;text-decoration:none;font-weight:600;font-size:13px;padding:10px 18px;border-radius:999px;">Open Admin Panel</a>
    </div>
  `;

  const deliveries = await Promise.all([
    sendTelegramMessage({ htmlText, inlineButtons }),
    sendResendEmail({
      db,
      subject: `[Paradiese B2B] ${enquiry.businessName} — ${enquiry.estimatedMonthlyKg} kg/mo`,
      html: emailHtml,
    }),
  ]);
  return deliveries.filter((d) => !d.skipped);
}
