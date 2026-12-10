import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const CRAFT_POINTS = [
  {
    title: 'Controlled Warm-Air Dehydration',
    desc: 'Removes excess moisture cleanly without scorching delicate aromatics or natural pigments.',
  },
  {
    title: 'Concentrated Kitchen Efficiency',
    desc: 'One spoon swaps chopping, peeling, and spoilage waste—staying free-flowing across seasons.',
  },
  {
    title: 'Sealed Small-Batch Freshness',
    desc: 'Packed in barrier-grade pouches at our Bhiwandi facility with traceable batch coding.',
  },
];

const CRAFT_GALLERY = [
  {
    src: '/images/products/beetroot-showcase.webp',
    alt: 'Paradiese Dehydrated Beetroot Powder natural crimson colour',
  },
  {
    src: '/images/products/garlic-showcase.webp',
    alt: 'Paradiese Dehydrated Garlic Powder gourmet pantry pouch',
  },
  {
    src: '/images/products/amla-showcase.webp',
    alt: 'Paradiese Dehydrated Amla Powder fruit extract pouch',
  },
  {
    src: '/images/products/dhaniya-showcase.webp',
    alt: 'Paradiese Roasted Dhaniya Coriander Powder pouch',
  },
];

export default function DehydrationCraftBand() {
  return (
    <section className="py-16 sm:py-22 bg-forest-deep text-cream">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Craft Narrative & Standards */}
          <div className="lg:col-span-6">
            <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold block mb-3">
              Inside Our Dehydration Craft
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-bold leading-[1.12] tracking-tight text-cream">
              Fresh harvest concentrated into pure, spoon-ready pantry essentials.
            </h2>
            <p className="mt-4 text-sm sm:text-base text-cream/75 leading-relaxed max-w-xl">
              Fresh tomatoes spoil in days and hand-peeling onions or garlic slows down every meal.
              Gentle dehydration locks in natural nutrition and vivid culinary flavour without wet-storage headaches.
            </p>

            <div className="mt-7 space-y-4 border-t border-cream/15 pt-6">
              {CRAFT_POINTS.map((point) => (
                <div key={point.title} className="flex items-start gap-3">
                  <CheckCircle2 size={18} className="text-gold shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold text-cream">{point.title}</h3>
                    <p className="text-xs sm:text-sm text-cream/70 mt-0.5 leading-relaxed">
                      {point.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/about"
                className="group inline-flex items-center gap-2 rounded-full bg-gold hover:bg-cream text-forest-deep px-6 py-3 text-xs sm:text-sm font-bold transition-all duration-200 hover:-translate-y-0.5"
              >
                Explore Our Process &amp; Standards
                <ArrowRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
              <span className="text-xs text-cream/60">
                FSSAI Lic. 11526099000148 • 100% Vegetarian
              </span>
            </div>
          </div>

          {/* Right Column: Pure Photographic 2x2 Visual Grid (Zero Clutter) */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3.5 sm:gap-4">
            {CRAFT_GALLERY.map((photo) => (
              <div
                key={photo.src}
                className="group overflow-hidden rounded-2xl border border-cream/10 bg-forest aspect-[4/3]"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
