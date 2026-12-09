import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../src/context/CartContext';
import Navbar from '../../src/components/Navbar';
import ShopPage from '../../src/pages/ShopPage';
import CombosPage from '../../src/pages/CombosPage';
import AboutPage from '../../src/pages/AboutPage';
import WholesalePage from '../../src/pages/WholesalePage';
import ContactPage from '../../src/pages/ContactPage';

vi.mock('lenis/react', () => ({
  useLenis: () => null,
}));

describe('Multi-Page Storefront Routes & Faceted Shop UX', () => {
  it('renders dedicated 1st-level category and page links in Navbar', () => {
    render(
      <MemoryRouter initialEntries={['/shop']}>
        <CartProvider initialItems={[]}>
          <Navbar onOpenCart={vi.fn()} />
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'All Products' })).toHaveAttribute('href', '/shop');
    expect(screen.getByRole('link', { name: 'Vegetables' })).toHaveAttribute(
      'href',
      '/collections/vegetable'
    );
    expect(screen.getByRole('link', { name: 'Spices' })).toHaveAttribute(
      'href',
      '/collections/spice'
    );
    expect(screen.getByRole('link', { name: 'Superfoods' })).toHaveAttribute(
      'href',
      '/collections/superfood'
    );
    expect(screen.getByRole('link', { name: 'Combos' })).toHaveAttribute('href', '/combos');
    expect(screen.getByRole('link', { name: 'Our Story' })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/contact');
  });

  it('filters and sorts products on /shop and /collections/:category', () => {
    render(
      <MemoryRouter initialEntries={['/collections/vegetable']}>
        <CartProvider initialItems={[]}>
          <Routes>
            <Route path="/collections/:category" element={<ShopPage />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Vegetable Powders', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 5 products');

    fireEvent.change(screen.getByLabelText('Filter by price range'), {
      target: { value: 'under-125' },
    });
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 2 products');
  });

  it('renders Combos, About, Wholesale, and Contact dedicated pages', () => {
    const { unmount } = render(
      <MemoryRouter>
        <CartProvider initialItems={[]}>
          <CombosPage onOpenCart={vi.fn()} />
        </CartProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: /Curated 3-Pack Pantry Trios/i })).toBeInTheDocument();
    unmount();

    const rAbout = render(
      <MemoryRouter>
        <AboutPage />
      </MemoryRouter>
    );
    expect(
      screen.getByRole('heading', { name: /Farm-Fresh Dehydration & Pure Standards/i })
    ).toBeInTheDocument();
    rAbout.unmount();

    const rWholesale = render(
      <MemoryRouter>
        <WholesalePage />
      </MemoryRouter>
    );
    expect(screen.getByText('MOQ: 5 kg Assorted')).toBeInTheDocument();
    rWholesale.unmount();

    render(
      <MemoryRouter>
        <ContactPage />
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: /Shipping, Storage & Purity FAQs/i })).toBeInTheDocument();
  });
});
