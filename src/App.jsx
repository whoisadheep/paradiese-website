import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ReactLenis, useLenis } from 'lenis/react';
import { ThemeProvider } from './context/ThemeContext';
import { StoreProvider } from './context/StoreContext';
import { CartProvider } from './context/CartContext';
import LoadingScreen from './components/LoadingScreen';
import Navbar from './components/Navbar';
import CartDrawer from './components/CartDrawer';
import Footer from './components/Footer';
import BackToTop from './components/BackToTop';
import { PageRouteSkeleton } from './components/Skeleton';
import HomePage from './pages/HomePage';

const ShopPage = lazy(() => import('./pages/ShopPage'));
const CombosPage = lazy(() => import('./pages/CombosPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const WholesalePage = lazy(() => import('./pages/WholesalePage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrderSuccessPage = lazy(() => import('./pages/OrderSuccessPage'));
const PolicyPage = lazy(() => import('./pages/PolicyPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

function ScrollToTopOnRoute() {
  const { pathname } = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    if (lenis) {
      lenis.scrollTo(0, { immediate: true });
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, lenis]);

  return null;
}

function AppShell({ cartOpen, openCart, closeCart }) {
  const { pathname } = useLocation();
  const isAdminRoute = pathname.startsWith('/admin');

  return (
    <div className="min-h-screen bg-ivory flex flex-col">
      {!isAdminRoute && <LoadingScreen />}
      {!isAdminRoute && <Navbar onOpenCart={openCart} />}

      <main className="flex-1">
        <Suspense fallback={<PageRouteSkeleton />}>
          <Routes>
            <Route path="/" element={<HomePage onOpenCart={openCart} />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/collections/:category" element={<ShopPage />} />
            <Route path="/combos" element={<CombosPage onOpenCart={openCart} />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/wholesale" element={<WholesalePage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route
              path="/products/:slug"
              element={<ProductDetailPage onOpenCart={openCart} />}
            />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/orders/:orderNumber" element={<OrderSuccessPage />} />
            <Route path="/policies/:policySlug" element={<PolicyPage />} />
            <Route path="/admin" element={<AdminPage />} />
            <Route path="*" element={<HomePage onOpenCart={openCart} />} />
          </Routes>
        </Suspense>
      </main>

      {!isAdminRoute && <Footer />}
      {!isAdminRoute && <BackToTop />}

      <CartDrawer open={cartOpen} onClose={closeCart} />
    </div>
  );
}

export default function App() {
  const [cartOpen, setCartOpen] = useState(false);
  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);

  return (
    <ThemeProvider>
      <BrowserRouter>
        <StoreProvider>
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
              <ScrollToTopOnRoute />
              <AppShell cartOpen={cartOpen} openCart={openCart} closeCart={closeCart} />
            </ReactLenis>
          </CartProvider>
        </StoreProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
