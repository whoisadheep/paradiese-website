import { Link } from 'react-router-dom';
import { ArrowRight, Building2, ShieldCheck, Sparkles } from 'lucide-react';
import { products } from '../data/products';
import Hero from '../components/Hero';
import BenefitsStrip from '../components/BenefitsStrip';
import CategoryCollections from '../components/CategoryCollections';
import ComboBundlesSection from '../components/ComboBundlesSection';
import ProductCard from '../components/ProductCard';

export default function HomePage({ onOpenCart }) {
  // Featured Best Sellers curated by weighted rating + badge
  const featuredProducts = [...products]
    .sort((a, b) => b.rating * Math.log(b.reviewCount + 1) - a.rating * Math.log(a.reviewCount + 1))
    .slice(0, 5);

  return (
    <>
      <Hero />
      <BenefitsStrip />
      <CategoryCollections />

      {/* Featured Best Sellers Strip linking directly to /shop */}
      <section className="py-14 sm:py-20 bg-ivory border-b border-cream">
        <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
                <Sparkles size={14} />
                <span>Customer Favourites</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-dark tracking-tight">
                Best Selling Pantry Staples
              </h2>
              <p className="text-sm sm:text-base text-muted mt-1">
                Highest-rated pouches across home kitchens and cloud kitchens.
              </p>
            </div>

            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-full bg-forest hover:bg-forest-deep text-cream px-5 py-2.5 text-xs sm:text-sm font-semibold transition-colors self-start md:self-auto shadow-xs"
            >
              View All {products.length} Products
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4 lg:gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      <ComboBundlesSection onOpenCart={onOpenCart} />

      {/* Brand Story & B2B Portal Gateway Section */}
      <section className="py-14 sm:py-20 bg-cream/45">
        <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-ivory border border-cream p-7 sm:p-9 flex flex-col justify-between shadow-2xs">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-3">
                <ShieldCheck size={15} />
                <span>Dehydration Craft & Purity</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-dark leading-tight">
                Why Paradiese Keeps Flavour Intact
              </h2>
              <p className="text-sm text-muted mt-3 leading-relaxed">
                Explore our gentle moisture-removal standards, FSSAI quality benchmarks, culinary recipe uses, and clean-label philosophy.
              </p>
            </div>
            <Link
              to="/about"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-forest-deep underline underline-offset-4 self-start"
            >
              Read Our Story & Quality Standards
              <ArrowRight size={15} />
            </Link>
          </div>

          <div className="rounded-3xl bg-forest text-cream p-7 sm:p-9 flex flex-col justify-between shadow-md">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold mb-3">
                <Building2 size={15} />
                <span>HoReCa & Retail Supply</span>
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold leading-tight">
                Buying for a Restaurant, Store, or Brand?
              </h2>
              <p className="text-sm text-cream/75 mt-3 leading-relaxed">
                Direct Bhiwandi hub dispatch, 5 kg–100 kg+ bulk supply tiers, private labelling, and HSN-tagged 5% GST invoicing.
              </p>
            </div>
            <Link
              to="/wholesale"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-gold text-forest-deep hover:bg-cream px-6 py-3 text-xs sm:text-sm font-bold transition-colors self-start"
            >
              Open Wholesale Portal
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
