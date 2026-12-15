import { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Save,
  Send,
} from 'lucide-react';
import { paiseToRupeesInput, rupeesInputToPaise } from './adminFormatters';

function buildDraft(settings) {
  return {
    announcementEnabled: Boolean(settings.announcementEnabled),
    announcementText: settings.announcementText || '',
    heroBannerNote: settings.heroBannerNote || '',
    freeShippingRupees: paiseToRupeesInput(settings.freeShippingThresholdPaise ?? 99900),
    standardShippingRupees: paiseToRupeesInput(settings.standardShippingPaise ?? 6000),
    supportWhatsapp: settings.supportWhatsapp || '',
    supportEmail: settings.supportEmail || '',
    showGstin: Boolean(settings.showGstin),
    gstin: settings.gstin || '',
    maintenanceMode: Boolean(settings.maintenanceMode),
  };
}

export default function AdminSettingsPanel({
  settings,
  onSaveSettings,
  alertCapabilities = {},
  onSendTestAlert,
}) {
  const [draft, setDraft] = useState(() => buildDraft(settings));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);
  const [testAlertOutcome, setTestAlertOutcome] = useState(null);

  const setField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const freePaise = rupeesInputToPaise(draft.freeShippingRupees);
    const stdPaise = rupeesInputToPaise(draft.standardShippingRupees);
    if (freePaise === null || stdPaise === null) {
      setError('Enter valid Rupee amounts for shipping threshold and flat delivery fee.');
      return;
    }

    const cleanedWhatsapp = draft.supportWhatsapp.replace(/\D/g, '');
    if (!/^[0-9]{10,15}$/.test(cleanedWhatsapp)) {
      setError('WhatsApp number must contain 10 to 15 digits (e.g. 919920329133).');
      return;
    }

    const cleanedGstin = draft.gstin.trim().toUpperCase();
    if (
      cleanedGstin &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(cleanedGstin)
    ) {
      setError('GSTIN must be 15 valid uppercase characters, or leave it blank.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onSaveSettings({
        announcementEnabled: draft.announcementEnabled,
        announcementText: draft.announcementText.trim(),
        heroBannerNote: draft.heroBannerNote.trim(),
        freeShippingThresholdPaise: freePaise,
        standardShippingPaise: stdPaise,
        supportWhatsapp: cleanedWhatsapp,
        supportEmail: draft.supportEmail.trim(),
        showGstin: draft.showGstin,
        gstin: cleanedGstin,
        maintenanceMode: draft.maintenanceMode,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-w-4xl">
      {/* Announcement & Hero */}
      <div className="rounded-2xl bg-ivory border border-forest/12 p-5 space-y-4">
        <div>
          <h3 className="font-serif text-xl font-bold text-dark">Storefront Banner &amp; Hero Notice</h3>
          <p className="text-xs text-muted mt-0.5">
            Controls the top promotional bar in the navigation header and the eyebrow label above your main homepage headline.
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-dark cursor-pointer">
          <input
            type="checkbox"
            checked={draft.announcementEnabled}
            onChange={(e) => setField('announcementEnabled', e.target.checked)}
            className="accent-forest h-4 w-4"
          />
          Show top storefront announcement strip
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-announcement" className="block text-xs font-semibold text-dark mb-1">
              Announcement Strip Message
            </label>
            <input
              id="set-announcement"
              type="text"
              required
              minLength={4}
              maxLength={220}
              value={draft.announcementText}
              onChange={(e) => setField('announcementText', e.target.value)}
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-xs text-dark focus:outline-none focus:border-forest"
            />
          </div>

          <div>
            <label htmlFor="set-hero-note" className="block text-xs font-semibold text-dark mb-1">
              Hero Eyebrow Caption
            </label>
            <input
              id="set-hero-note"
              type="text"
              required
              minLength={4}
              maxLength={160}
              value={draft.heroBannerNote}
              onChange={(e) => setField('heroBannerNote', e.target.value)}
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-xs text-dark focus:outline-none focus:border-forest"
            />
          </div>
        </div>
      </div>

      {/* Shipping Thresholds */}
      <div className="rounded-2xl bg-ivory border border-forest/12 p-5 space-y-4">
        <div>
          <h3 className="font-serif text-xl font-bold text-dark">Shipping &amp; Delivery Charges</h3>
          <p className="text-xs text-muted mt-0.5">
            Synced directly to Cart Drawer, Checkout totals, and Razorpay server-side order verification.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-free-ship" className="block text-xs font-semibold text-dark mb-1">
              Free Shipping Minimum (₹)
            </label>
            <input
              id="set-free-ship"
              type="number"
              min="0"
              step="1"
              value={draft.freeShippingRupees}
              onChange={(e) => setField('freeShippingRupees', e.target.value)}
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-sm font-bold text-forest tabular-nums focus:outline-none focus:border-forest"
            />
          </div>

          <div>
            <label htmlFor="set-flat-ship" className="block text-xs font-semibold text-dark mb-1">
              Flat Shipping Fee Below Minimum (₹)
            </label>
            <input
              id="set-flat-ship"
              type="number"
              min="0"
              step="1"
              value={draft.standardShippingRupees}
              onChange={(e) => setField('standardShippingRupees', e.target.value)}
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-sm font-bold text-forest tabular-nums focus:outline-none focus:border-forest"
            />
          </div>
        </div>
      </div>

      {/* Contacts & Compliance */}
      <div className="rounded-2xl bg-ivory border border-forest/12 p-5 space-y-4">
        <div>
          <h3 className="font-serif text-xl font-bold text-dark">Support Contacts, GSTIN &amp; Maintenance</h3>
          <p className="text-xs text-muted mt-0.5">
            Updates WhatsApp ordering buttons, footer contact details, GSTIN visibility, and emergency maintenance notices.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-whatsapp" className="block text-xs font-semibold text-dark mb-1">
              WhatsApp Number (with 91 country code)
            </label>
            <input
              id="set-whatsapp"
              type="text"
              value={draft.supportWhatsapp}
              onChange={(e) => setField('supportWhatsapp', e.target.value)}
              placeholder="919920329133"
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-xs text-dark focus:outline-none focus:border-forest"
            />
          </div>

          <div>
            <label htmlFor="set-email" className="block text-xs font-semibold text-dark mb-1">
              Customer Support Email
            </label>
            <input
              id="set-email"
              type="email"
              value={draft.supportEmail}
              onChange={(e) => setField('supportEmail', e.target.value)}
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-xs text-dark focus:outline-none focus:border-forest"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label htmlFor="set-gstin" className="block text-xs font-semibold text-dark mb-1">
              Business GSTIN (15 characters, optional)
            </label>
            <input
              id="set-gstin"
              type="text"
              maxLength={15}
              value={draft.gstin}
              onChange={(e) => setField('gstin', e.target.value.toUpperCase())}
              placeholder="27XXXXX0000X1Z5"
              className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3.5 py-2.5 text-xs font-mono text-dark focus:outline-none focus:border-forest"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 rounded-xl bg-cream/45 border border-forest/10 px-3.5 py-2.5 text-xs font-semibold text-dark cursor-pointer">
            <input
              type="checkbox"
              checked={draft.showGstin}
              onChange={(e) => setField('showGstin', e.target.checked)}
              className="accent-forest h-4 w-4"
            />
            Display GSTIN publicly in website footer
          </label>
        </div>

        <label className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.maintenanceMode}
            onChange={(e) => setField('maintenanceMode', e.target.checked)}
            className="accent-amber-700 h-4 w-4 mt-0.5 shrink-0"
          />
          <div>
            <span className="font-bold flex items-center gap-1.5">
              <AlertTriangle size={13} className="text-amber-700" />
              Show Storefront Maintenance Notice Banner
            </span>
            <span className="text-[11px] text-amber-900/80 block mt-0.5">
              Displays an amber notice at the top of the storefront directing urgent buyers to WhatsApp during inventory stock-taking or courier holidays.
            </span>
          </div>
        </label>
      </div>

      {error && (
        <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-xs text-red-700">
          {error}
        </p>
      )}

        <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-full bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream px-6 py-3 text-xs sm:text-sm font-semibold shadow-sm transition-colors cursor-pointer"
        >
          <Save size={15} />
          {saving ? 'Saving Storefront Settings...' : 'Save Storefront Settings'}
        </button>

        <button
          type="button"
          onClick={() => {
            setDraft(buildDraft(settings));
            setError('');
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-ivory hover:bg-cream px-5 py-3 text-xs font-semibold text-forest transition-colors cursor-pointer"
        >
          <RotateCcw size={14} />
          Reset Changes
        </button>
      </div>

      {/* Instant Order & B2B Alerts Card */}
      <div className="rounded-2xl bg-ivory border border-forest/12 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <BellRing size={16} className="text-forest" />
              <h3 className="font-serif text-xl font-bold text-dark">
                Instant Order &amp; B2B Alerts (Telegram + Email)
              </h3>
            </div>
            <p className="text-xs text-muted mt-0.5">
              Zero-server free alerts sent automatically on every confirmed COD / Prepaid order and wholesale quote — with a 1-tap WhatsApp Customer button.
            </p>
          </div>

          <button
            type="button"
            disabled={testingAlert || !onSendTestAlert}
            onClick={async () => {
              setTestingAlert(true);
              setTestAlertOutcome(null);
              try {
                const res = await onSendTestAlert();
                setTestAlertOutcome(res);
              } finally {
                setTestingAlert(false);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-forest/20 bg-cream/65 hover:bg-forest hover:text-cream disabled:opacity-50 px-4 py-2 text-xs font-semibold text-forest transition-colors cursor-pointer shrink-0"
          >
            {testingAlert ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            {testingAlert ? 'Sending Test...' : 'Send Test Order Alert'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-cream/45 border border-forest/10 p-3.5 flex items-center justify-between">
            <div>
              <strong className="block text-dark">Telegram Bot Push</strong>
              <span className="text-[11px] text-muted">TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                alertCapabilities.telegramConfigured
                  ? 'bg-leaf/15 text-forest border border-leaf/30'
                  : 'bg-cream text-muted border border-forest/15'
              }`}
            >
              {alertCapabilities.telegramConfigured ? (
                <>
                  <CheckCircle2 size={11} /> Active
                </>
              ) : (
                'Not Set'
              )}
            </span>
          </div>

          <div className="rounded-xl bg-cream/45 border border-forest/10 p-3.5 flex items-center justify-between">
            <div>
              <strong className="block text-dark">Gmail / Email (Resend)</strong>
              <span className="text-[11px] text-muted">
                Target: {alertCapabilities.alertEmailTo || draft.supportEmail || '—'}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                alertCapabilities.emailConfigured
                  ? 'bg-leaf/15 text-forest border border-leaf/30'
                  : 'bg-cream text-muted border border-forest/15'
              }`}
            >
              {alertCapabilities.emailConfigured ? (
                <>
                  <CheckCircle2 size={11} /> Active
                </>
              ) : (
                'Not Set'
              )}
            </span>
          </div>
        </div>

        {testAlertOutcome && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              testAlertOutcome.ok
                ? 'bg-leaf/15 border-leaf/35 text-forest'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {testAlertOutcome.ok
              ? 'Test alert delivered! Check your Telegram / Gmail inbox.'
              : testAlertOutcome.error || 'Could not send test alert.'}
          </div>
        )}
      </div>
    </form>
  );
}
