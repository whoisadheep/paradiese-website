import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, Mail, MessageCircle, Save } from 'lucide-react';
import {
  badgeStyleForB2b,
  formatAdminDate,
  normalizeIndianWhatsapp,
} from './adminFormatters';

const B2B_STATUS_OPTIONS = ['NEW', 'CONTACTED', 'QUOTED', 'WON', 'CLOSED'];

function B2BLeadCard({ enquiry, onSaveB2B }) {
  const [b2bStatus, setB2bStatus] = useState(enquiry.status || 'NEW');
  const [notes, setNotes] = useState(enquiry.notes || '');
  const [saving, setSaving] = useState(false);

  const waPhone = normalizeIndianWhatsapp(enquiry.phone);
  const waHref = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(
        `Hello ${enquiry.contactName}, thank you for contacting Paradiese Sundry Crunchy regarding wholesale supply (${enquiry.estimatedMonthlyKg} kg/mo - ${enquiry.productInterest}). Let us share our bulk rate card.`
      )}`
    : null;

  const mailHref = `mailto:${enquiry.email}?subject=${encodeURIComponent(
    `Wholesale Quote - ${enquiry.businessName} | Paradiese Sundry Crunchy`
  )}`;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveB2B({
        target: 'b2b',
        b2bId: enquiry.id,
        b2bStatus,
        notes: notes.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl bg-ivory border border-forest/12 p-4 sm:p-5 shadow-2xs space-y-3.5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Building2 size={16} className="text-forest shrink-0" />
            <h3 className="font-serif text-lg font-bold text-dark">{enquiry.businessName}</h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badgeStyleForB2b(
                enquiry.status
              )}`}
            >
              {enquiry.status}
            </span>
          </div>
          <p className="text-xs text-muted">
            Contact: <strong className="text-dark">{enquiry.contactName}</strong> • {enquiry.phone} •{' '}
            {enquiry.email} • {formatAdminDate(enquiry.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {waHref && (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366]/15 hover:bg-[#25D366]/25 text-forest border border-[#25D366]/40 px-3 py-1.5 text-[11px] font-semibold transition-colors"
            >
              <MessageCircle size={13} className="text-[#169C46]" />
              WhatsApp Quote
            </a>
          )}
          <a
            href={mailHref}
            className="inline-flex items-center gap-1.5 rounded-full bg-cream hover:bg-forest hover:text-cream border border-forest/15 px-3 py-1.5 text-[11px] font-semibold text-forest transition-colors"
          >
            <Mail size={13} />
            Email Quote
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl bg-cream/45 border border-cream p-3 text-xs">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-muted block">Requirement</span>
          <strong className="text-dark">{enquiry.productInterest}</strong>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-muted block">Est. Volume</span>
          <strong className="text-forest">{enquiry.estimatedMonthlyKg} kg / month</strong>
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-wider text-muted block">GSTIN &amp; Consent</span>
          <strong className="text-dark">
            {enquiry.gstin || 'No GSTIN'} • {enquiry.marketingConsent ? 'Opted in' : 'Quote only'}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
        <div className="sm:col-span-3">
          <label className="block text-[11px] font-semibold text-dark/80 mb-1">Lead Status</label>
          <select
            value={b2bStatus}
            onChange={(e) => setB2bStatus(e.target.value)}
            className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs font-medium text-dark focus:outline-none focus:border-forest"
          >
            {B2B_STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-7">
          <label className="block text-[11px] font-semibold text-dark/80 mb-1">Quote / Call Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Quoted Rs 380/kg ex-Bhiwandi, sample dispatched..."
            className="w-full rounded-xl border border-forest/20 bg-cream/35 px-3 py-2 text-xs text-dark focus:outline-none focus:border-forest"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-forest hover:bg-forest-deep disabled:opacity-60 text-cream px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Save size={14} />
            {saving ? 'Saving...' : 'Save Lead'}
          </button>
        </div>
      </div>
    </form>
  );
}

export default function AdminB2BPanel({ enquiries, onSaveB2B }) {
  const [statusFilter, setStatusFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (statusFilter === 'ALL') return enquiries;
    return enquiries.filter((e) => e.status === statusFilter);
  }, [enquiries, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-cream/55 border border-forest/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['ALL', ...B2B_STATUS_OPTIONS].map((st) => (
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
        <span className="text-xs font-medium text-muted">
          Showing {filtered.length} wholesale {filtered.length === 1 ? 'enquiry' : 'enquiries'}
        </span>
      </div>

      {enquiries.length === 0 ? (
        <div className="rounded-3xl bg-cream/40 border border-forest/12 px-6 py-12 text-center space-y-3 max-w-2xl mx-auto">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-ivory border border-forest/15 flex items-center justify-center text-forest shadow-2xs">
            <Building2 size={22} />
          </div>
          <div className="space-y-1">
            <h3 className="font-serif text-2xl font-bold text-dark">No B2B Quote Enquiries Yet</h3>
            <p className="text-xs sm:text-sm text-muted max-w-md mx-auto leading-relaxed">
              Bulk, hotel, and distributor requests submitted on your Wholesale page will show up here with GSTIN details and 1-click WhatsApp &amp; Email replies.
            </p>
          </div>
          <div className="pt-1">
            <Link
              to="/wholesale"
              className="inline-flex items-center gap-1.5 rounded-full bg-forest hover:bg-forest-deep text-cream px-5 py-2.5 text-xs font-semibold transition-colors"
            >
              <span>Preview Wholesale Page</span>
              <ExternalLink size={12} />
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-cream/40 border border-forest/10 p-10 text-center space-y-3">
          <p className="text-sm font-medium text-dark">No B2B quote requests in this status.</p>
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className="inline-flex items-center gap-1.5 rounded-full border border-forest/20 bg-ivory hover:bg-cream px-4 py-1.5 text-xs font-semibold text-forest cursor-pointer"
          >
            Show All Leads
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((enquiry) => (
            <B2BLeadCard key={enquiry.id} enquiry={enquiry} onSaveB2B={onSaveB2B} />
          ))}
        </div>
      )}
    </div>
  );
}
