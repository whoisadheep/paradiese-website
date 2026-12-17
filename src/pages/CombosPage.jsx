import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import ComboBundlesSection from '../components/ComboBundlesSection';
import { usePageSeo } from '../hooks/usePageSeo';

export default function CombosPage({ onOpenCart }) {
  usePageSeo({
    title: 'Pantry Combos & Trios | PARADIESE — Sundry Crunchy',
    description:
      'Save on curated 3-pack dehydrated vegetable, masala spice, and superfood pantry bundles from Paradiese Sundry Crunchy.',
    path: '/combos',
  });

  return (
    <div className="pt-24 sm:pt-28 lg:pt-32 bg-ivory min-h-[75vh]">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8 pt-4">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted mb-2">
          <Link to="/" className="hover:text-forest font-medium inline-flex items-center gap-1">
            <ArrowLeft size={13} />
            Home
          </Link>
          <span>/</span>
          <span className="text-dark font-semibold">Combos & Value Trios</span>
        </nav>
      </div>

      <ComboBundlesSection onOpenCart={onOpenCart} />

      {/* Pantry Value Comparison Section */}
      <section className="py-12 sm:py-16 bg-cream/40">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-leaf mb-2">
              <Sparkles size={14} />
              Smart Kitchen Savings
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-dark">
              Why Families Prefer 3-Pack Trios
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                title: 'Single 100 g Packs',
                subtitle: 'Great for first-time taste trials',
                perks: ['Lower upfront ticket', 'Easy spice drawer fit', 'Standard MRP savings'],
              },
              {
                title: '3-Pack Combo Trio (3 × 200 g)',
                subtitle: 'Best everyday balance + 15% extra off',
                highlighted: true,
                perks: [
                  'Covers complete curry or wellness routine',
                  'Saves 33%+ vs combined single MRPs',
                  '2 trios automatically unlock FREE shipping',
                ],
              },
              {
                title: '1 kg Kitchen Bulk Pouches',
                subtitle: 'Lowest cost per 100 g',
                perks: ['Up to 20% lower unit price', 'Resealable barrier lock', 'Ideal for large families'],
              },
            ].map((tier) => (
              <div
                key={tier.title}
                className={`rounded-2xl p-6 border ${
                  tier.highlighted
                    ? 'bg-forest text-cream border-forest shadow-lg'
                    : 'bg-ivory text-dark border-cream'
                }`}
              >
                <h3 className="font-serif text-lg font-bold">{tier.title}</h3>
                <p className={`text-xs mt-1 ${tier.highlighted ? 'text-gold' : 'text-muted'}`}>
                  {tier.subtitle}
                </p>
                <ul className="mt-4 space-y-2 text-xs">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <CheckCircle2
                        size={14}
                        className={`shrink-0 mt-0.5 ${
                          tier.highlighted ? 'text-gold' : 'text-leaf'
                        }`}
                      />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
