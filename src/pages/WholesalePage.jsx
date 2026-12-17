import { Link } from 'react-router-dom';
import { ArrowLeft, Boxes, Factory, Truck } from 'lucide-react';
import B2BSection from '../components/B2BSection';
import { usePageSeo } from '../hooks/usePageSeo';

export default function WholesalePage() {
  usePageSeo({
    title: 'Wholesale, HoReCa & Private Labelling | PARADIESE — Sundry Crunchy',
    description:
      'Direct B2B bulk dehydrated vegetable and spice powder manufacturer in Maharashtra. 5 kg to 100 kg+ HoReCa supply, GST billing, and private labelling.',
    path: '/wholesale',
  });

  return (
    <div className="pt-24 sm:pt-28 lg:pt-32 bg-ivory">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-8 pt-4 pb-10">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted mb-5">
          <Link to="/" className="hover:text-forest font-medium inline-flex items-center gap-1">
            <ArrowLeft size={13} />
            Home
          </Link>
          <span>/</span>
          <span className="text-dark font-semibold">Wholesale & B2B</span>
        </nav>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              Icon: Boxes,
              title: 'HoReCa & Cloud Kitchens',
              moq: 'MOQ: 5 kg Assorted',
              desc: 'Consistent colour, zero chopping waste, and ready 1 kg kitchen barrier pouches.',
            },
            {
              Icon: Truck,
              title: 'Retail Distributors & Grocers',
              moq: 'MOQ: 25 kg Case Packs',
              desc: 'Shelf-ready 100 g, 200 g, 500 g standing pouches across all 15 SKUs with full margin.',
            },
            {
              Icon: Factory,
              title: 'Private Label & Bulk Supply',
              moq: 'MOQ: 100 kg+ Per SKU',
              desc: 'Custom packaging, HSN-tagged 5% GST invoicing, and direct Bhiwandi hub dispatch.',
            },
          ].map(({ Icon, title, moq, desc }) => (
            <div
              key={title}
              className="rounded-2xl bg-cream/60 border border-cream p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="w-10 h-10 rounded-xl bg-forest/10 text-forest flex items-center justify-center">
                    <Icon size={20} />
                  </div>
                  <span className="text-[11px] font-bold bg-ivory text-forest border border-forest/15 px-3 py-1 rounded-full">
                    {moq}
                  </span>
                </div>
                <h2 className="font-serif text-lg font-bold text-dark">{title}</h2>
                <p className="text-xs text-muted mt-1.5 leading-relaxed">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <B2BSection />
    </div>
  );
}
