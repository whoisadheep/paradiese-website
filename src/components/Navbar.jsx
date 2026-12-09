import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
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
  ChevronDown,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { useLenis } from 'lenis/react';
import { navLinks, brandInfo, products, productCategories } from '../data/products';
import { useScrollPosition } from '../hooks/useScrollReveal';
import { useCart } from '../context/cartStore';
import { formatInr } from '../lib/commerce/money';
import { sanitizePlainText } from '../lib/commerce/schemas';

export default function Navbar({ onSelectCategory, onOpenCart }) {
  const lenis = useLenis();
  const location = useLocation();
  const navigate = useNavigate();
  const scrolled = useScrollPosition();
  const { itemCount } = useCart();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState('home');

  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Track active section on scroll while on HomePage
  useEffect(() => {
    if (location.pathname !== '/') {
      return undefined;
    }

    const handleScrollSpy = () => {
      const sections = [
        'home',
        'collections',
        'bundles',
        'products',
        'story',
        'quality',
        'b2b',
        'contact',
      ];
      const scrollPos = window.scrollY + 140;

      for (const section of sections) {
        const el = document.getElementById(section);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    handleScrollSpy();
    window.addEventListener('scroll', handleScrollSpy, { passive: true });
    return () => window.removeEventListener('scroll', handleScrollSpy);
  }, [location.pathname]);

  useEffect(() => {
    if (mobileOpen || searchOpen) {
      lenis?.stop();
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
      lenis?.start();
    }
    return () => {
      document.body.style.overflow = '';
      lenis?.start();
    };
  }, [mobileOpen, searchOpen, lenis]);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => searchInputRef.current?.focus(), 60);
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setCollectionsOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  useEffect(() => {
    if (!collectionsOpen) return undefined;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setCollectionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [collectionsOpen]);

  const scrollToTarget = useCallback(
    (href) => {
      setMobileOpen(false);
      setCollectionsOpen(false);
      document.body.style.overflow = '';
      lenis?.start();

      if (location.pathname !== '/') {
        navigate(href === '#home' ? '/' : `/${href}`);
        return;
      }

      setTimeout(() => {
        if (href === '#home') {
          if (lenis) {
            lenis.scrollTo(0, { duration: 1.2 });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        const target = document.querySelector(href);
        if (target) {
          if (lenis) {
            lenis.scrollTo(target, { offset: -96, duration: 1.2 });
          } else {
            target.scrollIntoView({ behavior: 'smooth' });
          }
        }
      }, 80);
    },
    [lenis, location.pathname, navigate]
  );

  const handleNavClick = useCallback(
    (e, href) => {
      e.preventDefault();
      scrollToTarget(href);
    },
    [scrollToTarget]
  );

  const handleCategoryJump = useCallback(
    (categoryId) => {
      onSelectCategory?.(categoryId);
      scrollToTarget('#products');
    },
    [onSelectCategory, scrollToTarget]
  );

  const searchResults = useMemo(() => {
    const clean = sanitizePlainText(searchQuery, 60).toLowerCase();
    if (!clean) return products.slice(0, 6);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(clean) ||
          p.category.toLowerCase().includes(clean) ||
          p.applications.some((a) => a.toLowerCase().includes(clean))
      )
      .slice(0, 8);
  }, [searchQuery]);

  const collectionCategories = useMemo(
    () => productCategories.filter((cat) => cat.id !== 'all'),
    []
  );

  const currentActiveSection = location.pathname !== '/' ? 'products' : activeSection;

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ease-out ${
          scrolled
            ? 'navbar-scrolled'
            : 'bg-ivory/90 backdrop-blur-md border-b border-cream/80'
        }`}
        role="banner"
      >
        {/* Top Storefront Utility Strip */}
        <div className="bg-forest-deep text-cream/90 text-[10px] sm:text-[11px] py-1.5 px-3 border-b border-forest-light/40">
          <div className="mx-auto max-w-7xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 truncate">
              <Truck size={12} className="text-gold shrink-0" />
              <span className="truncate font-medium">
                Free shipping across India on orders above{' '}
                <strong className="text-gold font-semibold">
                  {formatInr(brandInfo.freeShippingThresholdPaise)}
                </strong>
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-4 shrink-0 text-cream/75">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={12} className="text-leaf" />
                FSSAI Lic: {brandInfo.compliance.fssaiLicenseNumber}
              </span>
              <span>•</span>
              <a
                href="#b2b"
                onClick={(e) => handleNavClick(e, '#b2b')}
                className="hover:text-gold transition-colors font-medium"
              >
                Wholesale & Bulk Supply →
              </a>
            </div>
          </div>
        </div>

        {/* Main Storefront Navbar */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-4">
          <a
            href="#home"
            onClick={(e) => handleNavClick(e, '#home')}
            className="flex items-center gap-2.5 group shrink-0"
            aria-label="Paradiese Sundry Crunchy — Taste Never Ends"
          >
            <img
              src="/images/brand-logo-hi-res.webp"
              alt="Paradiese Sundry Crunchy"
              className="h-9 sm:h-11 w-auto object-contain drop-shadow-sm transition-transform duration-300 group-hover:scale-102"
              width={120}
              height={48}
            />
          </a>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-4 lg:gap-6">
            <ul className="flex items-center gap-4 lg:gap-6" role="list">
              {navLinks.map((link) => {
                const targetId = link.href.replace('#', '');
                const isActive = currentActiveSection === targetId;

                if (link.hasDropdown) {
                  return (
                    <li key={link.href} className="relative" ref={dropdownRef}>
                      <button
                        type="button"
                        onClick={() => setCollectionsOpen((prev) => !prev)}
                        aria-expanded={collectionsOpen}
                        className={`relative inline-flex items-center gap-1 font-sans text-sm font-medium transition-colors duration-200 py-1 cursor-pointer ${
                          isActive || collectionsOpen
                            ? 'text-forest font-semibold'
                            : 'text-dark/75 hover:text-forest'
                        }`}
                      >
                        <span>{link.label}</span>
                        <ChevronDown
                          size={14}
                          className={`transition-transform duration-200 ${
                            collectionsOpen ? 'rotate-180 text-forest' : ''
                          }`}
                        />
                        {isActive && (
                          <span
                            className="absolute left-0 -bottom-1 w-full h-[2px] bg-gold rounded-full"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {collectionsOpen && (
                        <div className="absolute left-0 top-full mt-3 w-80 rounded-2xl bg-ivory border border-forest/10 shadow-xl p-3 z-50 animate-fade-in">
                          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-leaf">
                            Shop by Category
                          </div>
                          <div className="flex flex-col gap-1 mt-1">
                            {collectionCategories.map((cat) => {
                              const count = products.filter(
                                (p) => p.filterCategory === cat.id
                              ).length;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => handleCategoryJump(cat.id)}
                                  className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-cream/80 transition-colors flex items-start justify-between gap-2 group cursor-pointer"
                                >
                                  <div>
                                    <div className="text-sm font-semibold text-dark group-hover:text-forest">
                                      {cat.label}
                                    </div>
                                    <p className="text-[11px] text-muted line-clamp-1 mt-0.5">
                                      {cat.description}
                                    </p>
                                  </div>
                                  <span className="text-[11px] font-semibold bg-forest/10 text-forest px-2 py-0.5 rounded-full shrink-0">
                                    {count}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="mt-2 pt-2 border-t border-cream">
                            <button
                              type="button"
                              onClick={() => handleCategoryJump('all')}
                              className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-forest hover:bg-forest hover:text-cream transition-colors cursor-pointer"
                            >
                              <span>Browse All {products.length} Pantry Essentials</span>
                              <ArrowRight size={14} />
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                }

                return (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      onClick={(e) => handleNavClick(e, link.href)}
                      className={`relative font-sans text-sm font-medium transition-colors duration-200 py-1 ${
                        isActive ? 'text-forest font-semibold' : 'text-dark/75 hover:text-forest'
                      }`}
                    >
                      {link.label}
                      {isActive && (
                        <span
                          className="absolute left-0 -bottom-1 w-full h-[2px] bg-gold rounded-full"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Right E-Commerce Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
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

            <a
              href="#b2b"
              onClick={(e) => handleNavClick(e, '#b2b')}
              className="hidden lg:inline-flex items-center gap-1.5 bg-forest text-cream rounded-full px-4 py-2 text-xs font-semibold transition-all duration-200 hover:bg-forest-deep active:scale-95 shadow-xs"
            >
              <Leaf size={13} className="text-gold" strokeWidth={2.2} />
              Bulk Quote
            </a>

            <button
              type="button"
              className="md:hidden flex items-center justify-center w-10 h-10 rounded-xl text-forest hover:bg-forest/5 active:bg-forest/10 transition-colors cursor-pointer touch-manipulation"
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

      {/* Mobile Drawer Rendered via Portal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`fixed inset-0 z-[100] md:hidden transition-all duration-300 ${
              mobileOpen
                ? 'opacity-100 pointer-events-auto visible'
                : 'opacity-0 pointer-events-none invisible'
            }`}
            aria-hidden={!mobileOpen}
          >
            <div
              className="absolute inset-0 bg-forest-deep/60 backdrop-blur-xs transition-opacity duration-300"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu backdrop"
            />

            <div
              className={`absolute top-0 right-0 h-[100dvh] w-[86%] max-w-sm bg-ivory shadow-2xl transition-transform duration-300 ease-out flex flex-col z-[101] ${
                mobileOpen ? 'translate-x-0' : 'translate-x-full'
              }`}
              role="dialog"
              aria-modal="true"
              aria-label="Mobile Navigation"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-cream shrink-0 bg-ivory">
                <img
                  src="/images/brand-logo-hi-res.webp"
                  alt="Paradiese"
                  className="h-10 w-auto object-contain"
                />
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
                  Storefront
                </div>

                <ul className="flex flex-col gap-1" role="list">
                  {navLinks.map((link) => {
                    const targetId = link.href.replace('#', '');
                    const isActive = currentActiveSection === targetId;

                    return (
                      <li key={link.href}>
                        <a
                          href={link.href}
                          onClick={(e) => handleNavClick(e, link.href)}
                          className={`flex items-center justify-between py-3 px-3.5 rounded-xl text-base font-medium transition-all ${
                            isActive
                              ? 'bg-forest/8 text-forest font-semibold border-l-4 border-gold shadow-2xs'
                              : 'text-dark/85 hover:bg-cream hover:text-dark'
                          }`}
                        >
                          <span>{link.label}</span>
                          <ArrowRight
                            size={16}
                            className={isActive ? 'text-forest' : 'text-muted/40'}
                          />
                        </a>
                      </li>
                    );
                  })}
                </ul>

                <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted/70 px-3 mt-5 mb-2">
                  Quick Categories
                </div>
                <div className="grid grid-cols-1 gap-1.5 px-1">
                  {collectionCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleCategoryJump(cat.id)}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-cream/60 hover:bg-cream text-xs font-semibold text-forest text-left cursor-pointer"
                    >
                      <span>{cat.label}</span>
                      <ArrowRight size={13} />
                    </button>
                  ))}
                </div>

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
                    href={`https://wa.me/${brandInfo.whatsapp}?text=Hello%20Paradiese,%20I%20would%20like%20to%20discuss%20a%20business%20enquiry.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full bg-[#25D366] text-white rounded-full py-3 text-xs font-semibold hover:bg-[#20BA5A] transition-all shadow-xs"
                  >
                    <MessageCircle size={16} />
                    WhatsApp Us ({brandInfo.phone})
                  </a>
                </div>

                <div className="mt-6 pt-4 border-t border-cream/80 text-xs text-muted flex flex-col gap-2 px-1">
                  <div className="flex items-center gap-2 text-dark/70">
                    <Phone size={13} className="text-forest" />
                    <span>{brandInfo.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-dark/70 break-all">
                    <Mail size={13} className="text-forest shrink-0" />
                    <span className="text-[11px]">{brandInfo.email}</span>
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
