import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ReactLenis } from 'lenis/react';
import { CartProvider } from './context/CartContext';
import LoadingScreen from './components/LoadingScreen';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import HomePage from './pages/HomePage';

const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));

export default function App() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [cartOpen, setCartOpen] = useState(false);

  return (
    <BrowserRouter>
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
              onOpenCart={() => setCartOpen(true)}
            />

            <main>
              <Suspense fallback={<div className="min-h-screen bg-ivory" />}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <HomePage
                        activeCategory={activeCategory}
                        onSelectCategory={setActiveCategory}
                        onOpenCart={() => setCartOpen(true)}
                      />
                    }
                  />
                  <Route
                    path="/products/:slug"
                    element={<ProductDetailPage onOpenCart={() => setCartOpen(true)} />}
                  />
                  <Route
                    path="*"
                    element={
                      <HomePage
                        activeCategory={activeCategory}
                        onSelectCategory={setActiveCategory}
                        onOpenCart={() => setCartOpen(true)}
                      />
                    }
                  />
                </Routes>
              </Suspense>
            </main>

            <Footer />
            <BackToTop />

            <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
          </div>
        </ReactLenis>
      </CartProvider>
    </BrowserRouter>
  );
}
