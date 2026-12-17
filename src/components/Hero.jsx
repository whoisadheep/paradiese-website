import { ArrowRight, Star, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/commerce/money';
import SmartImage from './SmartImage';

const QUICK_RANGE_TILES = [
  {
    id: 'vegetable',
    label: 'Vegetables',
    sub: 'Tomato, Onion & Garlic',
    href: '/collections/vegetable',
    image: '/images/products/tomato-showcase.webp',
    alt: 'Paradiese Dehydrated Tomato Powder pouch',
  },
  {
    id: 'spice',
    label: 'Spices',
    sub: 'Kashmiri Chilli, Jeera & More',
    href: '/collections/spice',
    image: '/images/products/kashmiri-chilli-showcase.webp',
    alt: 'Paradiese Kashmiri Chilli Powder pouch',
  },
  {
    id: 'superfood',
    label: 'Superfoods',
    sub: 'Moringa, Amla & Fruit Mix',
    href: '/collections/superfood',
    image: '/images/products/moringa-showcase.webp',
    alt: 'Paradiese Moringa Powder pouch',
  },
];

export default function Hero() {
  const { products, settings } = useStore();
  const freeShippingRupees = formatInr(settings.freeShippingThresholdPaise ?? 99900).replace(
    /\.00$/,
    ''
  );

  return (
    <section
      id="hero"
      className="relative overflow-hidden bg-forest-deep text-cream pt-24 sm:pt-32 lg:pt-36 pb-10 sm:pb-14 lg:pb-16"
    >
      {/* Full-Bleed Editorial Spice & Harvest Tabletop Backdrop */}
      <div className="absolute inset-0 pointer-events-none select-none" aria-hidden="true">
        <picture>
          <source media="(max-width: 639px)" srcSet="/images/hero-harvest-backdrop-mobile.webp" />
          <img
            src="/images/hero-harvest-backdrop.webp"
            alt=""
            className="w-full h-full object-cover object-center opacity-95"
            width={1920}
            height={1280}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
        {/* Multi-stop Deep Emerald Scrim: solid depth under left headline, crisp walnut spice board top-right */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#092D1D]/92 via-[#092D1D]/76 to-[#092D1D]/92 lg:bg-gradient-to-r lg:from-[#092D1D] lg:via-[#092D1D]/85 lg:to-[#092D1D]/15" />
        <div className="hidden lg:block absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#092D1D] via-[#092D1D]/65 to-transparent" />
      </div>

      <div className="relative z-10 mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* ── Left Column: Editorial Value Promise & Actions ── */}
          <div className="lg:col-span-6 flex flex-col items-start lg:pb-3">
            <div className="flex items-center gap-3 mb-4 sm:mb-5">
              <span className="uppercase text-[11px] font-semibold tracking-[0.22em] text-gold">
                {settings.heroBannerNote || 'Small-Batch Dehydrated Kitchen Pantry'}
              </span>
              <span
                className="inline-block w-10 sm:w-14 h-[1.5px] bg-gold rounded-full"
                aria-hidden="true"
              />
            </div>

            <h1 className="font-serif font-bold text-cream text-4xl sm:text-5xl lg:text-[54px] xl:text-[62px] leading-[1.06] tracking-tight drop-shadow-xs">
              Real Indian produce,
              <br />
              dried at{' '}
              <em className="text-gold font-serif italic font-medium">
                peak harvest
              </em>
              <span className="text-gold">.</span>
            </h1>

            <p className="mt-4 sm:mt-5 text-cream/85 text-sm sm:text-base lg:text-[17px] leading-relaxed max-w-xl">
              {products.length} single-ingredient vegetable, spice, and fruit powders with zero
              artificial dyes, zero preservatives, and zero chopping waste—packed fresh from our
              Bhiwandi facility.
            </p>

            {/* High-Contrast Tactile CTAs */}
            <div className="mt-6 sm:mt-7 flex flex-col xs:flex-row flex-wrap items-stretch xs:items-center gap-3.5 sm:gap-4 w-full xs:w-auto">
              <Link
                to="/shop"
                className="group inline-flex items-center justify-center gap-2.5 bg-gold hover:bg-cream text-forest-deep rounded-full px-7 py-3.5 text-sm font-bold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/25 active:translate-y-0 active:scale-[0.98]"
              >
                <span>Shop All {products.length} Powders</span>
                <ArrowRight
                  size={16}
                  strokeWidth={2.2}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>

              <Link
                to="/combos"
                className="group inline-flex items-center justify-center gap-2 rounded-full border border-cream/35 bg-cream/10 hover:bg-cream/20 backdrop-blur-xs text-cream font-semibold px-6 py-3.5 text-sm transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0"
              >
                <span>Save 15% on Trio Kits</span>
                <ArrowRight
                  size={15}
                  className="transition-transform duration-200 group-hover:translate-x-1"
                />
              </Link>
            </div>

            {/* Concrete Verification Bar */}
            <div className="mt-7 sm:mt-8 pt-5 border-t border-cream/15 w-full flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-cream/85">
              <span className="inline-flex items-center gap-1.5 font-semibold text-cream">
                <Star size={14} className="fill-gold text-gold" />
                4.8/5 across 1,400+ pouches
              </span>
              <span className="inline-flex items-center gap-1.5 text-cream/75">
                <Truck size={14} className="text-gold" />
                Free shipping {freeShippingRupees}+
              </span>
              <span className="inline-flex items-center gap-1.5 text-cream/75">
                <ShieldCheck size={14} className="text-gold" />
                FSSAI Certified • Zero Fillers
              </span>
            </div>
          </div>

          {/* ── Right Column: Elevated Tasting Mosaic Revealing Harvest Board Above ── */}
          <div className="lg:col-span-6 lg:pt-28 space-y-3 sm:space-y-3.5">
            <div className="rounded-3xl bg-[#092D1D]/60 backdrop-blur-md border border-cream/15 p-3 sm:p-3.5 shadow-2xl space-y-3">
              {/* Featured Pantry Banner Card */}
              <Link
                to="/shop"
                className="group relative block overflow-hidden rounded-2xl border border-cream/15 bg-[#EFEAD9] dark:bg-[#192920]"
              >
                <SmartImage
                  src="/images/hero-composition.webp"
                  alt="Paradiese Sundry Crunchy natural dehydrated onion powder pouch with fresh red onions and harvest backdrop"
                  containerClassName="w-full h-[185px] sm:h-[220px] lg:h-[225px]"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.025]"
                  width={836}
                  height={360}
                  loading="eager"
                  fetchPriority="high"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-dark/85 via-dark/30 to-transparent pointer-events-none" />
                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-3 text-cream">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold block drop-shadow-xs">
                      100 g • 200 g • 500 g • 1 kg Pouches
                    </span>
                    <span className="font-serif text-base sm:text-xl font-bold drop-shadow-xs">
                      Everyday Kitchen &amp; HoReCa Pantry
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold group-hover:bg-cream text-forest-deep px-3.5 py-1.5 text-xs font-bold shrink-0 transition-colors">
                    Explore
                    <ArrowRight size={13} />
                  </span>
                </div>
              </Link>

              {/* 3-Range Instant Category Shortcuts */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {QUICK_RANGE_TILES.map((tile) => (
                  <Link
                    key={tile.id}
                    to={tile.href}
                    className="group relative rounded-xl overflow-hidden border border-cream/15 bg-[#EFEAD9] dark:bg-[#192920] aspect-[4/3] sm:aspect-[5/4] block transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <SmartImage
                      src={tile.image}
                      alt={tile.alt}
                      containerClassName="w-full h-full"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      loading="eager"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-dark/88 via-dark/35 to-transparent" />
                    <div className="absolute inset-x-2.5 bottom-2 sm:inset-x-3 sm:bottom-2.5 text-cream">
                      <div className="font-serif text-xs sm:text-sm font-bold leading-tight flex items-center justify-between gap-1">
                        <span className="truncate">{tile.label}</span>
                        <ArrowRight
                          size={12}
                          className="shrink-0 opacity-80 group-hover:translate-x-0.5 transition-transform"
                        />
                      </div>
                      <div className="hidden sm:block text-[10px] text-cream/80 truncate mt-0.5">
                        {tile.sub}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
