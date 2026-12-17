import { Link } from 'react-router-dom';
import { ArrowLeft, HelpCircle } from 'lucide-react';
import ContactSection from '../components/ContactSection';
import { usePageSeo } from '../hooks/usePageSeo';
import { buildFaqJsonLd, safeJsonLdStringify } from '../lib/commerce/seo';

const FOOD_FAQS = [
  {
    q: 'How are Paradiese pouches packed and shipped?',
    a: 'All spice, vegetable, and superfood powders are heat-sealed in food-grade moisture-barrier standing pouches and dispatched from our Bhiwandi, Maharashtra hub within 24–48 business hours.',
  },
  {
    q: 'What is the shelf life and do products need refrigeration?',
    a: 'Sealed pouches carry a 12-month shelf life (9 months for Dehydrated Fruits Mix) with no refrigeration required. Simply reseal tightly and store in a cool, dry pantry away from humidity.',
  },
  {
    q: 'Are there any added colours, fillers, or anti-caking agents?',
    a: 'No. Every pouch is 100% pure dehydrated produce or whole spice with zero synthetic dyes, zero starches, and zero chemical preservatives.',
  },
  {
    q: 'What is your replacement policy if a pouch arrives damaged?',
    a: 'If a package arrives damaged, torn, or with a compromised seal, share a photo on WhatsApp (+91 99203 29133) within 48 hours of delivery for a free immediate replacement or refund.',
  },
];

export default function ContactPage() {
  usePageSeo({
    title: 'Contact & Support FAQs | PARADIESE — Sundry Crunchy',
    description:
      'Reach Paradiese Sundry Crunchy in Bhiwandi, Maharashtra for retail orders, shipping updates, shelf life questions, or B2B quotes.',
    path: '/contact',
  });

  const faqJsonLd = safeJsonLdStringify(buildFaqJsonLd(FOOD_FAQS));

  return (
    <div className="pt-24 sm:pt-28 lg:pt-32 bg-cream">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: faqJsonLd }}
      />
      <div className="mx-auto max-w-5xl px-5 sm:px-8 pt-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted">
          <Link to="/" className="hover:text-forest font-medium inline-flex items-center gap-1">
            <ArrowLeft size={13} />
            Home
          </Link>
          <span>/</span>
          <span className="text-dark font-semibold">Contact & FAQs</span>
        </nav>
      </div>

      <ContactSection />

      <section className="bg-ivory py-14 sm:py-20 border-t border-cream">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <div className="text-center mb-10">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
              <HelpCircle size={14} />
              Frequently Asked Questions
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-dark">
              Shipping, Storage & Purity FAQs
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {FOOD_FAQS.map((item) => (
              <div
                key={item.q}
                className="rounded-2xl bg-cream/45 border border-cream p-5 sm:p-6"
              >
                <h3 className="font-serif text-base sm:text-lg font-bold text-dark">{item.q}</h3>
                <p className="text-xs sm:text-sm text-muted mt-2 leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
