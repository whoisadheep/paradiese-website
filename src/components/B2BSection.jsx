import { useState } from 'react';
import { Building2, PackageCheck, FileSpreadsheet, Send, CheckCircle2, ShieldCheck } from 'lucide-react';
import { brandInfo } from '../data/products';
import { useStore } from '../context/StoreContext';
import { b2bEnquirySchema } from '../lib/commerce/schemas';

const INITIAL_FORM = {
  businessName: '',
  contactName: '',
  phone: '',
  email: '',
  gstin: '',
  productInterest: 'Tomato Powder, Onion Powder & Kashmiri Chilli (Bulk)',
  estimatedMonthlyKg: 25,
  notes: '',
  marketingConsent: false,
};

export default function B2BSection() {
  const { products, settings } = useStore();
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const [submittedQuote, setSubmittedQuote] = useState(null);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsed = b2bEnquirySchema.safeParse({
      ...form,
      estimatedMonthlyKg: Number(form.estimatedMonthlyKg),
    });

    if (!parsed.success) {
      const nextErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key && !nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const data = parsed.data;

    const whatsappBody = encodeURIComponent(
      `B2B Bulk Quote Request — Paradiese Sundry Crunchy\n` +
        `Business: ${data.businessName}\n` +
        `Contact: ${data.contactName} (${data.phone})\n` +
        `Email: ${data.email}\n` +
        `${data.gstin ? `GSTIN: ${data.gstin}\n` : ''}` +
        `Products: ${data.productInterest}\n` +
        `Estimated Qty: ${data.estimatedMonthlyKg} kg/month\n` +
        `${data.notes ? `Notes: ${data.notes}` : ''}`
    );

    // Open WhatsApp synchronously within the user click gesture before async API persistence
    window.open(`https://wa.me/${supportWhatsapp}?text=${whatsappBody}`, '_blank');

    try {
      const res = await fetch('/api/b2b-enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        keepalive: true,
      });
      if (!res.ok) {
        setSubmittedQuote(data);
        return;
      }
      setSubmittedQuote(data);
    } catch {
      setSubmittedQuote(data);
    }
  };

  return (
    <section
      id="b2b"
      className="py-16 sm:py-24 bg-forest text-cream relative overflow-hidden"
    >
      <div
        className="absolute -left-24 -top-24 w-96 h-96 rounded-full pointer-events-none opacity-20"
        style={{
          background: 'radial-gradient(circle, rgba(201,154,59,0.35) 0%, transparent 70%)',
        }}
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: B2B Value Proposition */}
          <div className="lg:col-span-5">
            <span className="uppercase text-[11px] font-semibold tracking-[0.22em] text-gold block mb-3">
              Wholesale & Foodservice
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold leading-tight">
              Bulk Supply, HoReCa & Private Labelling
            </h2>
            <p className="text-cream/75 text-sm sm:text-base mt-4 leading-relaxed">
              Partner directly with our Bhiwandi dispatch hub for consistent moisture-controlled pouches,
              HSN-compliant GST tax invoices, and custom retail or bulk foodservice packs.
            </p>

            <div className="mt-7 space-y-4">
              <div className="flex items-start gap-3.5 bg-forest-deep/45 border border-cream/10 rounded-2xl p-4">
                <Building2 size={20} className="text-gold shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-cream">Hotels, Cloud Kitchens & Caterers</h3>
                  <p className="text-xs text-cream/65 mt-0.5">
                    Zero prep waste and batch-consistent colour across tomato, onion, garlic, and masala bases.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 bg-forest-deep/45 border border-cream/10 rounded-2xl p-4">
                <PackageCheck size={20} className="text-leaf shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-cream">Supermarkets & Retail Distributors</h3>
                  <p className="text-xs text-cream/65 mt-0.5">
                    Full {products.length}-SKU standing pouch lineup in 100 g, 200 g, 500 g, and 1 kg shelf formats.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3.5 bg-forest-deep/45 border border-cream/10 rounded-2xl p-4">
                <FileSpreadsheet size={20} className="text-gold shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-semibold text-sm text-cream">GST Billing & FSSAI Traceability</h3>
                  <p className="text-xs text-cream/65 mt-0.5">
                    5% GST invoicing with HSN codes (0712 / 0904–0910 / 0813) and FSSAI batch documentation.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Validated Bulk Quote Request Form */}
          <div className="lg:col-span-7">
            <div className="bg-ivory text-dark rounded-2xl sm:rounded-3xl p-6 sm:p-8 shadow-2xl border border-cream">
              <div className="flex items-center justify-between gap-3 mb-6">
                <div>
                  <h3 className="font-serif text-xl sm:text-2xl font-bold text-dark">
                    Request Wholesale Quote
                  </h3>
                  <p className="text-xs text-muted mt-0.5">
                    Validated B2B enquiry • Direct dispatch from Bhiwandi, Maharashtra
                  </p>
                </div>
                <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold bg-cream text-forest px-3 py-1.5 rounded-full">
                  <ShieldCheck size={13} className="text-leaf" />
                  5% GST Input Credit
                </span>
              </div>

              {submittedQuote ? (
                <div className="bg-cream/60 border border-forest/15 rounded-2xl p-6 text-center">
                  <CheckCircle2 size={34} className="text-forest mx-auto mb-3" />
                  <h4 className="font-serif text-xl font-bold text-dark">
                    Quote Request Prepared!
                  </h4>
                  <p className="text-xs sm:text-sm text-muted mt-1.5 max-w-md mx-auto">
                    Thank you, <strong>{submittedQuote.contactName}</strong> ({submittedQuote.businessName}).
                    Your enquiry for ~{submittedQuote.estimatedMonthlyKg} kg/month has been formatted for our sales desk.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedQuote(null);
                      setForm(INITIAL_FORM);
                    }}
                    className="mt-5 rounded-full bg-forest text-cream px-6 py-2.5 text-xs font-semibold hover:bg-forest-deep transition-colors cursor-pointer"
                  >
                    Submit Another Enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-dark/85 mb-1">
                        Business / Kitchen Name *
                      </label>
                      <input
                        type="text"
                        value={form.businessName}
                        onChange={(e) => handleChange('businessName', e.target.value)}
                        placeholder="e.g., Gurudev Mart / Spice Kitchen"
                        className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                      />
                      {errors.businessName && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.businessName}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-dark/85 mb-1">
                        Contact Person *
                      </label>
                      <input
                        type="text"
                        value={form.contactName}
                        onChange={(e) => handleChange('contactName', e.target.value)}
                        placeholder="Full name"
                        className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                      />
                      {errors.contactName && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.contactName}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-dark/85 mb-1">
                        Mobile / WhatsApp (India) *
                      </label>
                      <input
                        type="tel"
                        value={form.phone}
                        onChange={(e) => handleChange('phone', e.target.value)}
                        placeholder="9920329133"
                        className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                      />
                      {errors.phone && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-dark/85 mb-1">
                        Business Email *
                      </label>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => handleChange('email', e.target.value)}
                        placeholder="procurement@company.com"
                        className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                      />
                      {errors.email && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.email}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-dark/85 mb-1">
                        GSTIN (Optional)
                      </label>
                      <input
                        type="text"
                        value={form.gstin}
                        onChange={(e) => handleChange('gstin', e.target.value)}
                        placeholder="27AABCP9999K1Z5"
                        maxLength={15}
                        className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm uppercase focus:outline-none focus:border-forest"
                      />
                      {errors.gstin && (
                        <p className="text-[11px] text-red-600 mt-1">{errors.gstin}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-dark/85 mb-1">
                        Estimated Monthly Requirement (kg) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={form.estimatedMonthlyKg}
                        onChange={(e) => handleChange('estimatedMonthlyKg', e.target.value)}
                        className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                      />
                      {errors.estimatedMonthlyKg && (
                        <p className="text-[11px] text-red-600 mt-1">
                          {errors.estimatedMonthlyKg}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-dark/85 mb-1">
                      Products & Packaging Format *
                    </label>
                    <input
                      type="text"
                      value={form.productInterest}
                      onChange={(e) => handleChange('productInterest', e.target.value)}
                      className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2.5 text-sm focus:outline-none focus:border-forest"
                    />
                    {errors.productInterest && (
                      <p className="text-[11px] text-red-600 mt-1">{errors.productInterest}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-dark/85 mb-1">
                      Additional Notes
                    </label>
                    <textarea
                      rows={2}
                      value={form.notes}
                      onChange={(e) => handleChange('notes', e.target.value)}
                      placeholder="Custom pack size, private labelling, or delivery location details..."
                      className="w-full rounded-xl border border-forest/15 bg-cream/35 px-3.5 py-2 text-sm focus:outline-none focus:border-forest"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.marketingConsent}
                      onChange={(e) => handleChange('marketingConsent', e.target.checked)}
                      className="mt-0.5 accent-forest"
                    />
                    <span>
                      I consent to receive wholesale price lists and order updates via WhatsApp/Email (DPDP compliant).
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-forest hover:bg-forest-deep text-cream py-3.5 text-sm font-semibold transition-all shadow-sm cursor-pointer"
                  >
                    <Send size={16} />
                    Submit Bulk Quote via WhatsApp
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
