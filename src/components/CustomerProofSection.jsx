import { Link } from 'react-router-dom';
import { ArrowRight, Quote, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/commerce/money';
import SmartImage from './SmartImage';

const FEATURED_REVIEW_SLUGS = ['tomato-powder', 'kashmiri-chilli-powder', 'moringa-powder'];

export default function CustomerProofSection() {
  const { products } = useStore();
  const testimonials = FEATURED_REVIEW_SLUGS.map((slug) => {
    const product = products.find((p) => p.slug === slug);
    const review = product?.reviews?.[1] || product?.reviews?.[0];
    if (!product || !review) return null;
    return { product, review };
  }).filter(Boolean);

  if (testimonials.length === 0) return null;

  return (
    <section className="py-14 sm:py-20 bg-cream/40 border-b border-cream">
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-10">
          <div>
            <span className="uppercase text-[11px] font-semibold tracking-[0.22em] text-leaf block mb-2">
              Real Kitchen Feedback
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold text-dark tracking-tight">
              Trusted by Home Cooks &amp; Chefs
            </h2>
            <p className="text-sm sm:text-base text-muted mt-1 max-w-2xl">
              Every pouch review links straight to the batch-packed staple used in the kitchen.
            </p>
          </div>

          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-forest hover:text-forest-deep underline underline-offset-4 self-start md:self-auto"
          >
            Explore all {products.length} rated pouches
            <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-7">
          {testimonials.map(({ product, review }) => (
            <div
              key={`${product.slug}-${review.author}`}
              className="rounded-2xl bg-ivory border border-forest/10 p-6 flex flex-col justify-between gap-5 shadow-2xs hover:shadow-md transition-shadow"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-0.5 text-gold" aria-label={`${review.rating} out of 5 stars`}>
                    {[...Array(review.rating)].map((_, idx) => (
                      <Star key={idx} size={13} className="fill-gold text-gold" />
                    ))}
                  </div>
                  <span className="rounded-full bg-cream px-2.5 py-0.5 text-[10px] font-semibold text-forest">
                    {review.useCase}
                  </span>
                </div>

                <div className="relative">
                  <Quote size={18} className="text-gold/50 mb-2" aria-hidden="true" />
                  <p className="text-sm text-dark/90 leading-relaxed">&ldquo;{review.comment}&rdquo;</p>
                </div>

                <div className="mt-4 text-xs text-muted">
                  <strong className="text-dark">{review.author}</strong> • {review.city}
                </div>
              </div>

              <Link
                to={`/products/${product.slug}`}
                className="group pt-4 border-t border-cream flex items-center gap-3 hover:text-forest transition-colors"
              >
                <SmartImage
                  src={product.image}
                  alt={product.name}
                  containerClassName="w-12 h-12 rounded-lg bg-cream shrink-0"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-dark group-hover:text-forest truncate">
                    {product.name}
                  </div>
                  <div className="text-[11px] text-muted">
                    From {formatInr(product.variants[0].pricePaise)} (100 g)
                  </div>
                </div>
                <ArrowRight
                  size={15}
                  className="text-forest shrink-0 group-hover:translate-x-0.5 transition-transform"
                />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
