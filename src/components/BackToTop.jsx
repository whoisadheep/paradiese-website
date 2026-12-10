import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUp } from 'lucide-react';
import { useLenis } from 'lenis/react';

export default function BackToTop() {
  const lenis = useLenis();
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setVisible(window.scrollY > 420);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    if (lenis) {
      lenis.scrollTo(0, {
        duration: 1.3,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Lift above sticky mobile bottom Add-to-Cart bar on product detail pages
  const isProductPage = pathname.startsWith('/products/');
  const bottomOffsetClass = isProductPage ? 'bottom-24 md:bottom-6' : 'bottom-6';

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll back to top"
      className={`fixed ${bottomOffsetClass} right-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-forest text-cream border border-gold/40 shadow-lg shadow-forest/25 flex items-center justify-center transition-all duration-300 ease-out hover:bg-forest-deep hover:border-gold hover:scale-110 active:scale-95 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-4 pointer-events-none'
      }`}
    >
      <ArrowUp size={18} strokeWidth={2.4} className="text-gold" />
    </button>
  );
}
