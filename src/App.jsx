import { useState } from 'react';
import { ReactLenis } from 'lenis/react';
import { CartProvider } from './context/CartContext';
import LoadingScreen from './components/LoadingScreen';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import BenefitsStrip from './components/BenefitsStrip';
import CategoryCollections from './components/CategoryCollections';
import ProductGrid from './components/ProductGrid';
import ProductDetail from './components/ProductDetail';
import CartDrawer from './components/CartDrawer';
import BrandStory from './components/BrandStory';
import QualitySection from './components/QualitySection';
import CulinarySection from './components/CulinarySection';
import B2BSection from './components/B2BSection';
import ContactSection from './components/ContactSection';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';

export default function App() {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <CartProvider>
      <ReactLenis
        root
        options={{
          lerp: 0.08,
          duration: 1.2,
          smoothWheel: true,
          wheelMultiplier: 1,
          touchMultiplier: 1.6,
          infinite: false,
        }}
      >
        <div className="min-h-screen bg-ivory">
          <LoadingScreen />
          <Navbar
            onSelectCategory={setActiveCategory}
            onSelectProduct={setSelectedProduct}
            onOpenCart={() => setCartOpen(true)}
          />

          <main>
            <Hero />
            <BenefitsStrip />
            <CategoryCollections
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
            />
            <ProductGrid
              activeCategory={activeCategory}
              onSelectCategory={setActiveCategory}
              onSelectProduct={setSelectedProduct}
            />
            <BrandStory />
            <QualitySection />
            <CulinarySection />
            <B2BSection />
            <ContactSection />
          </main>

          <Footer />
          <BackToTop />

          <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />

          {selectedProduct && (
            <ProductDetail
              product={selectedProduct}
              onClose={() => setSelectedProduct(null)}
              onOpenCart={() => setCartOpen(true)}
            />
          )}
        </div>
      </ReactLenis>
    </CartProvider>
  );
}
