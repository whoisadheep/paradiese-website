import { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Leaf,
  Menu,
  X,
  ArrowRight,
  MessageCircle,
  Phone,
  Mail,
  ShoppingBag,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useLenis } from 'lenis/react';
import { navLinks, brandInfo } from '../data/products';
import { useScrollPosition } from '../hooks/useScrollReveal';
import { useCart } from '../context/cartStore';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/commerce/money';
import { sanitizePlainText } from '../lib/commerce/schemas';
import { setBodyScrollLocked } from '../lib/scrollLock';
import ThemeToggle from './ThemeToggle';

export default function Navbar({ onOpenCart }) {
  const lenis = useLenis();
  const navigate = useNavigate();
  const scrolled = useScrollPosition();
  const { itemCount } = useCart();
  const { products, settings } = useStore();
  const supportWhatsapp = settings.supportWhatsapp || brandInfo.whatsapp;
  const supportEmail = settings.supportEmail || brandInfo.email;
  const freeThreshold =
    settings.freeShippingThresholdPaise ?? brandInfo.freeShippingThresholdPaise;
  const announcementText =
    settings.announcementText ||
    `Free shipping across India on orders above ${formatInr(freeThreshold)}`;

  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const searchInputRef = useRef(null);

  useEffect(() => {
    setBodyScrollLocked('navbar', mobileOpen || searchOpen, lenis);
    return () => {
      setBodyScrollLocked('navbar', false, lenis);
    };
  }, [mobileOpen, searchOpen, lenis]);

  useEffect(() => {
    let focusTimer;
    if (searchOpen) {
      focusTimer = setTimeout(() => searchInputRef.current?.focus(), 60);
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [searchOpen]);

  const searchResults = useMemo(() => {
    const clean = sanitizePlainText(searchQuery, 60).toLowerCase();
    if (!clean) return products.slice(0, 6);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(clean) ||
          p.category.toLowerCase().includes(clean) ||
          (p.applications || []).some((a) => a.toLowerCase().includes(clean))
      )
      .slice(0, 8);
  }, [searchQuery, products]);

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ease-out ${
          scrolled
            ? 'navbar-scrolled'
            : 'bg-ivory/95 backdrop-blur-md border-b border-cream/80'
        }`}
        role="banner"
      >
        {settings.maintenanceMode && (
          <div className="bg-amber-100 text-amber-950 text-[11px] font-medium py-1.5 px-3 text-center border-b border-amber-300">
            Storefront Maintenance Notice: Online orders may pause briefly. Reach us on WhatsApp ({supportWhatsapp}) for urgent dispatch.
          </div>
        )}

        {/* Top Storefront Utility Strip */}
        {settings.announcementEnabled && (
          <div className="bg-forest-deep text-cream/90 text-[10px] sm:text-[11px] py-1.5 px-3 border-b border-forest-light/40">
            <div className="mx-auto max-w-[1500px] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 truncate">
                <Truck size={12} className="text-gold shrink-0" />
                <span className="truncate font-medium">
                  {announcementText}
                  {settings.announcementText ===
                    'Free shipping across India on orders above ₹999' &&
                    freeThreshold !== 99900 && (
                      <> ({formatInr(freeThreshold)} minimum)</>
                    )}
                </span>
              </div>

              <div className="hidden sm:flex items-center gap-4 shrink-0 text-cream/75">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={12} className="text-leaf" />
                  FSSAI Lic: {brandInfo.compliance.fssaiLicenseNumber}
                </span>
                <span>•</span>
                <Link
                  to="/wholesale"
                  className="hover:text-gold transition-colors font-medium"
                >
                  Wholesale &amp; Bulk Supply →
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Main Storefront Multi-Page Navbar */}
        <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 group shrink-0"
            aria-label="Paradiese Sundry Crunchy — Home"
          >
            <img
              src="/images/brand-logo-hi-res.webp"
              alt="Paradiese Sundry Crunchy"
              className="h-9 sm:h-11 w-auto object-contain drop-shadow-sm transition-transform duration-300 group-hover:scale-102"
              width={120}
              height={48}
            />
          </Link>

          {/* Desktop 1st-Level Category & Page Navigation (Baymard Best Practice) */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center">
            <ul className="flex items-center gap-5 xl:gap-7" role="list">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <NavLink
                    to={link.href}
                    className={({ isActive }) =>
                      `relative font-sans text-[13px] xl:text-sm font-medium transition-colors duration-200 py-1 whitespace-nowrap ${
                        isActive ? 'text-forest font-semibold' : 'text-dark/75 hover:text-forest'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {link.label}
                        {isActive && (
                          <span
                            className="absolute left-0 -bottom-1 w-full h-[2px] bg-gold rounded-full"
                            aria-hidden="true"
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          {/* Right E-Commerce Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <ThemeToggle />

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="flex items-center justify-center w-10 h-10 rounded-full text-dark/80 hover:text-forest hover:bg-cream/80 transition-colors cursor-pointer"
            >
              <Search size={19} strokeWidth={2} />
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping cart with ${itemCount} items`}
              className="relative flex items-center justify-center gap-1.5 h-10 px-2.5 sm:px-3.5 rounded-full bg-cream/80 hover:bg-cream border border-forest/15 text-forest transition-all cursor-pointer active:scale-96"
            >
              <ShoppingBag size={18} strokeWidth={2} />
              <span className="hidden sm:inline text-xs font-semibold">Cart</span>
              <span
                className={`min-w-5 h-5 px-1 rounded-full text-[11px] font-bold flex items-center justify-center transition-colors ${
                  itemCount > 0 ? 'bg-forest text-cream' : 'bg-forest/15 text-forest'
                }`}
              >
                {itemCount}
              </span>
            </button>

            <NavLink
              to="/wholesale"
              className="hidden sm:inline-flex items-center gap-1.5 bg-forest text-cream rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 hover:bg-forest-deep active:scale-95 shadow-xs whitespace-nowrap"
            >
              <Leaf size={13} className="text-gold" strokeWidth={2.2} />
              Wholesale
            </NavLink>

            <button
              type="button"
              className="lg:hidden flex items-center justify-center w-10 h-10 rounded-xl text-forest hover:bg-forest/5 active:bg-forest/10 transition-colors cursor-pointer touch-manipulation"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
            >
              <Menu size={24} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </header>

      {/* Product Search Modal (Portal) */}
      {typeof document !== 'undefined' &&
        searchOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[105] bg-forest-deep/60 backdrop-blur-xs flex items-start justify-center p-4 sm:pt-20 animate-fade-in"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSearchOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Search Paradiese catalog"
          >
            <div className="w-full max-w-xl bg-ivory rounded-2xl shadow-2xl border border-cream overflow-hidden animate-scale-up">
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-cream">
                <Search size={18} className="text-forest shrink-0" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search powders, spices, moringa, soups, tandoori..."
                  className="w-full bg-transparent text-sm sm:text-base text-dark placeholder:text-muted/70 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="w-8 h-8 rounded-full bg-cream flex items-center justify-center text-forest cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="max-h-[60vh] overflow-y-auto p-3 divide-y divide-cream/70">
                {searchResults.length === 0 ? (
                  <p className="text-center text-sm text-muted py-8">
                    No matching products found. Try searching “tomato”, “chilli”, or “moringa”.
                  </p>
                ) : (
                  searchResults.map((product) => {
                    const baseVariant = product.variants[0];
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/products/${product.slug}`);
                        }}
                        className="w-full flex items-center gap-3.5 p-2.5 rounded-xl hover:bg-cream/70 transition-colors text-left cursor-pointer"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-14 h-11 rounded-lg object-cover bg-cream shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-leaf">
                            {product.category}
                          </div>
                          <div className="font-serif font-bold text-sm text-dark truncate">
                            {product.name}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold text-forest">
                            {formatInr(baseVariant.pricePaise)}
                          </div>
                          <div className="text-[10px] text-muted">
                            {baseVariant.weightLabel} pack
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Mobile & Tablet Drawer Rendered via Portal */}
      {typeof document !== 'undefined' &&
        mobileOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] lg:hidden transition-all duration-300 opacity-100 pointer-events-auto visible"
            aria-hidden={!mobileOpen}
          >
            <div
              className="absolute inset-0 bg-forest-deep/60 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu backdrop"
            />

            <div
              className="absolute top-0 right-0 h-[100dvh] w-[86%] max-w-sm bg-ivory shadow-2xl flex flex-col z-[101]"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-cream shrink-0 bg-ivory">
                <Link to="/" onClick={() => setMobileOpen(false)}>
                  <img
                    src="/images/brand-logo-hi-res.webp"
                    alt="Paradiese"
                    className="h-10 w-auto object-contain"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="w-10 h-10 rounded-full bg-cream/80 hover:bg-cream border border-forest/10 flex items-center justify-center text-forest cursor-pointer active:scale-95 transition-all"
                  aria-label="Close navigation menu"
                >
                  <X size={20} strokeWidth={2.2} />
                </button>
              </div>

              <nav
                data-lenis-prevent
                className="flex-1 px-4 py-5 overflow-y-auto overscroll-contain"
              >
                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted/70 px-3 mb-2">
                  Explore Pages
                </div>

                <ul className="flex flex-col gap-1" role="list">
                  <li>
                    <NavLink
                      to="/"
                      end
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between py-3 px-3.5 rounded-xl text-base font-medium transition-all ${
                          isActive
                            ? 'bg-forest/8 text-forest font-semibold border-l-4 border-gold shadow-2xs'
                            : 'text-dark/85 hover:bg-cream hover:text-dark'
                        }`
                      }
                    >
                      <span>Home</span>
                      <ArrowRight size={16} />
                    </NavLink>
                  </li>
                  {navLinks.map((link) => (
                    <li key={link.href}>
                      <NavLink
                        to={link.href}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center justify-between py-3 px-3.5 rounded-xl text-base font-medium transition-all ${
                            isActive
                              ? 'bg-forest/8 text-forest font-semibold border-l-4 border-gold shadow-2xs'
                              : 'text-dark/85 hover:bg-cream hover:text-dark'
                          }`
                        }
                      >
                        <span>{link.label}</span>
                        <ArrowRight size={16} />
                      </NavLink>
                    </li>
                  ))}
                  <li>
                    <NavLink
                      to="/wholesale"
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between py-3 px-3.5 rounded-xl text-base font-medium transition-all ${
                          isActive
                            ? 'bg-forest/8 text-forest font-semibold border-l-4 border-gold shadow-2xs'
                            : 'text-dark/85 hover:bg-cream hover:text-dark'
                        }`
                      }
                    >
                      <span>Wholesale & Bulk</span>
                      <ArrowRight size={16} />
                    </NavLink>
                  </li>
                </ul>

                <div className="mt-6 pt-5 border-t border-cream flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenCart?.();
                    }}
                    className="flex items-center justify-center gap-2 w-full bg-forest text-cream rounded-full py-3 text-sm font-semibold hover:bg-forest-deep transition-all shadow-sm cursor-pointer"
                  >
                    <ShoppingBag size={16} />
                    View Cart ({itemCount})
                  </button>

                  <a
                    href={`https://wa.me/${supportWhatsapp}?text=Hello%20Paradiese,%20I%20would%20like%20to%20discuss%20a%20business%20enquiry.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full bg-[#25D366] text-white rounded-full py-3 text-xs font-semibold hover:bg-[#20BA5A] transition-all shadow-xs"
                  >
                    <MessageCircle size={16} />
                    WhatsApp Us ({supportWhatsapp})
                  </a>
                </div>

                <div className="mt-6 pt-4 border-t border-cream/80 text-xs text-muted flex flex-col gap-2 px-1">
                  <div className="flex items-center gap-2 text-dark/70">
                    <Phone size={13} className="text-forest" />
                    <span>{supportWhatsapp}</span>
                  </div>
                  <div className="flex items-center gap-2 text-dark/70 break-all">
                    <Mail size={13} className="text-forest shrink-0" />
                    <span className="text-[11px]">{supportEmail}</span>
                  </div>
                </div>
              </nav>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
