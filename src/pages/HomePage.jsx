import { Link } from 'react-router-dom';
import { ArrowRight, Building2 } from 'lucide-react';
import { brandInfo } from '../data/products';
import { usePageSeo } from '../hooks/usePageSeo';
import { buildOrganizationJsonLd, safeJsonLdStringify } from '../lib/commerce/seo';
import Hero from '../components/Hero';
import BenefitsStrip from '../components/BenefitsStrip';
import CategoryCollections from '../components/CategoryCollections';
import CulinaryMatrixSection from '../components/CulinaryMatrixSection';
import DehydrationCraftBand from '../components/DehydrationCraftBand';
import ComboBundlesSection from '../components/ComboBundlesSection';
import CustomerProofSection from '../components/CustomerProofSection';

export default function HomePage({ onOpenCart }) {
  usePageSeo({
    title: 'PARADIESE — Sundry Crunchy | Pure Dehydrated Vegetable & Spice Powders India',
    description:
      'Shop 100% pure, preservative-free dehydrated vegetable powders, Kashmiri spices, and superfood blends direct from Paradiese Sundry Crunchy (Bhiwandi, India). D2C pouches & HoReCa bulk supply.',
    path: '/',
  });

  const organizationJsonLd = safeJsonLdStringify(buildOrganizationJsonLd(brandInfo));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: organizationJsonLd }}
      />
      <Hero />
      <BenefitsStrip />
      <CategoryCollections />
      <CulinaryMatrixSection />
      <DehydrationCraftBand />
      <ComboBundlesSection onOpenCart={onOpenCart} />
      <CustomerProofSection />

      {/* Compact HoReCa, Food-Tech & Private Label Gateway Strip */}
      <section className="py-12 sm:py-16 bg-ivory">
        <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-forest text-cream px-6 py-8 sm:px-10 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-md">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold mb-2">
                <Building2 size={15} />
                <span>HoReCa &amp; Bulk Trade Supply</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight">
                Sourcing 5 kg to 100 kg+ for restaurants, cloud kitchens, or retail?
              </h2>
              <p className="text-sm text-cream/75 mt-2 leading-relaxed">
                Direct Bhiwandi hub dispatch, HSN-tagged 5% GST billing, bulk pouch tiers, and custom private-label runs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/wholesale"
                className="group inline-flex items-center gap-2 rounded-full bg-gold hover:bg-cream text-forest-deep px-7 py-3.5 text-xs sm:text-sm font-bold transition-all duration-200 hover:-translate-y-0.5"
              >
                Open Wholesale Portal
                <ArrowRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-full border border-cream/30 hover:border-cream text-cream px-5 py-3.5 text-xs sm:text-sm font-semibold transition-colors"
              >
                Speak With Dispatch
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
