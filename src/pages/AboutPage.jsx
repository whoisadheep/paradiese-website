import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { brandInfo } from '../data/products';
import BrandStory from '../components/BrandStory';
import QualitySection from '../components/QualitySection';
import CulinarySection from '../components/CulinarySection';
import { usePageSeo } from '../hooks/usePageSeo';

export default function AboutPage() {
  usePageSeo({
    title: 'Our Story & Quality Standards | PARADIESE — Sundry Crunchy',
    description:
      'Learn how Paradiese dehydrates pure Indian tomatoes, onions, garlic, spices, and moringa without preservatives at our Bhiwandi facility.',
    path: '/about',
  });

  return (
    <div className="pt-24 sm:pt-28 lg:pt-32 bg-ivory">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8 py-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-forest font-medium inline-flex items-center gap-1">
            <ArrowLeft size={13} />
            Home
          </Link>
          <span>/</span>
          <span className="text-dark font-semibold">Our Story & Quality</span>
        </nav>

        <div className="rounded-3xl bg-cream/65 border border-cream p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
              <ShieldCheck size={14} />
              <span>FSSAI Lic. {brandInfo.compliance.fssaiLicenseNumber}</span>
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold text-dark leading-tight">
              Farm-Fresh Dehydration & Pure Standards
            </h1>
            <p className="text-sm sm:text-base text-muted mt-3 leading-relaxed">
              From harvest selection to gentle moisture removal and airtight barrier pouches, discover how Paradiese locks in natural pigments, essential oils, and authentic aroma without a single artificial preservative.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-full bg-forest hover:bg-forest-deep text-cream px-6 py-3 text-sm font-semibold transition-colors"
            >
              Shop Pantry Range
              <ArrowRight size={15} />
            </Link>
            <Link
              to="/wholesale"
              className="inline-flex items-center gap-2 rounded-full bg-ivory hover:bg-cream text-forest border border-forest/20 px-6 py-3 text-sm font-semibold transition-colors"
            >
              Wholesale & Bulk
            </Link>
          </div>
        </div>
      </div>

      <BrandStory />
      <QualitySection />
      <CulinarySection />
    </div>
  );
}
