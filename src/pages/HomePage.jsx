import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLenis } from 'lenis/react';
import Hero from '../components/Hero';
import BenefitsStrip from '../components/BenefitsStrip';
import CategoryCollections from '../components/CategoryCollections';
import ComboBundlesSection from '../components/ComboBundlesSection';
import ProductGrid from '../components/ProductGrid';
import BrandStory from '../components/BrandStory';
import QualitySection from '../components/QualitySection';
import CulinarySection from '../components/CulinarySection';
import B2BSection from '../components/B2BSection';
import ContactSection from '../components/ContactSection';

export default function HomePage({
  activeCategory,
  onSelectCategory,
  onOpenCart,
}) {
  const location = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    if (!location.hash) return;
    const target = document.querySelector(location.hash);
    if (target) {
      setTimeout(() => {
        if (lenis) {
          lenis.scrollTo(target, { offset: -96, duration: 1.0 });
        } else {
          target.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    }
  }, [location.hash, lenis]);

  return (
    <>
      <Hero />
      <BenefitsStrip />
      <CategoryCollections
        activeCategory={activeCategory}
        onSelectCategory={onSelectCategory}
      />
      <ComboBundlesSection onOpenCart={onOpenCart} />
      <ProductGrid
        activeCategory={activeCategory}
        onSelectCategory={onSelectCategory}
      />
      <BrandStory />
      <QualitySection />
      <CulinarySection />
      <B2BSection />
      <ContactSection />
    </>
  );
}
