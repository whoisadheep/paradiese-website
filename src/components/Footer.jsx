import { MapPin, Phone, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import { brandInfo, navLinks } from '../data/products';
import { useStore } from '../context/StoreContext';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
  const lenis = useLenis();
  const { products, settings } = useStore();
  const supportEmail = settings.supportEmail || brandInfo.email;
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;
  const displayPhone =
    supportWhatsapp === brandInfo.whatsapp ? brandInfo.phone : `+91 ${supportWhatsapp}`;

  function handleBackToTop(e) {
    e.preventDefault();
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.4 });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  const emailHref = `mailto:${supportEmail}?subject=Business%20Enquiry%20-%20Paradiese%20Sundry%20Crunchy`;
  const whatsappHref = `https://wa.me/${supportWhatsapp}?text=Hello%20Paradiese,%20I%20would%20like%20to%20discuss%20a%20business%20enquiry.`;

  return (
    <footer className="bg-forest-deep text-cream border-t border-forest-light/40" role="contentinfo">
      <div className="max-w-7xl mx-auto pt-12 sm:pt-16 pb-10 sm:pb-12 px-4 sm:px-6 md:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-8 lg:gap-10 pb-10 sm:pb-12 border-b border-cream/10">
          {/* Col 1 — Brand & Regulatory Compliance */}
          <div className="md:col-span-4 lg:col-span-3 flex flex-col items-start">
            <Link
              to="/"
              className="inline-block group mb-4"
              aria-label="Paradiese — Home"
            >
              <img
                src="/images/brand-logo-hi-res.webp"
                alt="Paradiese Sundry Crunchy"
                className="h-11 sm:h-12 w-auto object-contain brightness-105"
                width={130}
                height={52}
              />
            </Link>

            <p className="font-serif italic text-gold text-sm tracking-wide mb-3">
              “Taste Never Ends”
            </p>

            <p className="text-xs sm:text-sm text-cream/65 leading-relaxed max-w-sm mb-4">
              {brandInfo.description}
            </p>

            <div className="rounded-xl bg-forest/50 border border-cream/10 px-3 py-2.5 text-[11px] text-cream/80 space-y-1 w-full">
              <div className="flex items-center gap-1.5 font-semibold text-gold">
                <ShieldCheck size={13} className="text-leaf shrink-0" />
                <span>FSSAI Lic. No: {brandInfo.compliance.fssaiLicenseNumber}</span>
              </div>
              <p className="text-cream/60">
                {settings.showGstin && settings.gstin ? `GSTIN: ${settings.gstin} • ` : ''}
                Origin: {brandInfo.compliance.countryOfOrigin} • 100% Pure &amp; Natural
              </p>
            </div>
          </div>

          {/* Col 2 — Head Office & Contact */}
          <div className="md:col-span-4 lg:col-span-3">
            <h4 className="text-xs uppercase tracking-[0.2em] font-semibold text-gold mb-4">
              Head Office & Packer
            </h4>
            <div className="flex items-start gap-2.5 text-xs text-cream/75 leading-relaxed mb-4">
              <MapPin size={16} className="text-leaf shrink-0 mt-0.5" />
              <div>
                <p className="text-cream font-medium">{brandInfo.headOffice.line1}</p>
                <p>{brandInfo.headOffice.line2}</p>
                <p className="text-cream/90">{brandInfo.headOffice.cityStateZip}</p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2 border-t border-cream/10 text-xs">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-cream/80 hover:text-cream transition-colors"
              >
                <Phone size={14} className="text-[#25D366] shrink-0" />
                <span>WhatsApp: {displayPhone}</span>
              </a>

              <a
                href={emailHref}
                className="flex items-center gap-2 text-cream/80 hover:text-cream transition-colors break-all"
              >
                <Mail size={14} className="text-gold shrink-0" />
                <span>{supportEmail}</span>
              </a>
            </div>
          </div>

          {/* Col 3 — Navigation Links */}
          <div className="md:col-span-4 lg:col-span-2">
            <h4 className="text-xs uppercase tracking-[0.2em] font-semibold text-gold mb-4">
              Explore
            </h4>
            <ul className="flex flex-col gap-2.5" role="list">
              <li>
                <Link
                  to="/"
                  className="text-cream/70 hover:text-cream text-xs sm:text-sm transition-colors inline-block hover:translate-x-0.5 duration-200"
                >
                  Home
                </Link>
              </li>
              {navLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.href}
                    className="text-cream/70 hover:text-cream text-xs sm:text-sm transition-colors inline-block hover:translate-x-0.5 duration-200"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/wholesale"
                  className="text-cream/70 hover:text-cream text-xs sm:text-sm transition-colors inline-block hover:translate-x-0.5 duration-200"
                >
                  Wholesale & B2B
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4 — SEO Product Catalogue Links */}
          <div className="md:col-span-12 lg:col-span-4">
            <h4 className="text-xs uppercase tracking-[0.2em] font-semibold text-gold mb-4">
              Pantry Essentials ({products.length} Products)
            </h4>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:gap-y-2">
              {products.map((product) => (
                <Link
                  key={product.id}
                  to={`/products/${product.slug}`}
                  className="text-cream/70 hover:text-cream text-xs transition-colors group flex items-center gap-1.5 truncate"
                >
                  <span className="w-1 h-1 rounded-full bg-leaf/60 group-hover:bg-gold transition-colors shrink-0" />
                  <span className="truncate">{product.name}</span>
                </Link>
              ))}
            </div>

            <div className="mt-5 pt-4 border-t border-cream/10 text-xs text-cream/50">
              <p>Pack sizes: 100g • 200g • 500g • 1kg</p>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-cream/50">
          <p>© {CURRENT_YEAR} PARADIESE — SUNDRY CRUNCHY. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            <Link to="/policies/privacy" className="hover:text-cream transition-colors">
              Privacy Policy
            </Link>
            <Link to="/policies/terms" className="hover:text-cream transition-colors">
              Terms
            </Link>
            <Link to="/policies/shipping" className="hover:text-cream transition-colors">
              Shipping
            </Link>
            <Link
              to="/policies/refund-cancellation"
              className="hover:text-cream transition-colors"
            >
              Refund &amp; Cancellation
            </Link>
          </div>
          <div className="flex items-center gap-4">
            <span className="italic font-serif text-cream/60">Taste Never Ends</span>
            <span>•</span>
            <Link to="/admin" className="hover:text-cream transition-colors">
              Admin
            </Link>
            <span>•</span>
            <a
              href="#top"
              onClick={handleBackToTop}
              className="hover:text-cream transition-colors"
            >
              Back to top ↑
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
