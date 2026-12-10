import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../src/context/CartContext';
import Navbar from '../../src/components/Navbar';
import ShopPage from '../../src/pages/ShopPage';
import ComboBundlesSection from '../../src/components/ComboBundlesSection';
import B2BSection from '../../src/components/B2BSection';
import Footer from '../../src/components/Footer';
import HomePage from '../../src/pages/HomePage';
import { comboBundles, products } from '../../src/data/products';

vi.mock('lenis/react', () => ({
  useLenis: () => null,
}));

describe('Storefront E-Commerce UI Integration', () => {
  it('updates navbar cart badge count when Quick Add or inline 500 g switch is clicked on a product card', () => {
    render(
      <MemoryRouter>
        <CartProvider initialItems={[]}>
          <Navbar onOpenCart={vi.fn()} />
          <ShopPage />
        </CartProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('button', { name: /Open shopping cart with 0 items/i })
    ).toBeInTheDocument();

    const addButtons = screen.getAllByRole('button', { name: /Add 100 g/i });
    expect(addButtons.length).toBe(products.length);

    // Toggle first product card to 500 g inline and add
    const fiveHundredButtons = screen.getAllByRole('button', { name: /500 g ★/i });
    fireEvent.click(fiveHundredButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: /Add 500 g/i }));

    expect(
      screen.getByRole('button', { name: /Open shopping cart with 1 items/i })
    ).toBeInTheDocument();
  });

  it('adds curated 3-pack combo bundles into the cart', () => {
    render(
      <MemoryRouter>
        <CartProvider initialItems={[]}>
          <Navbar onOpenCart={vi.fn()} />
          <ComboBundlesSection onOpenCart={vi.fn()} />
        </CartProvider>
      </MemoryRouter>
    );

    expect(comboBundles).toHaveLength(3);
    const comboBtns = screen.getAllByRole('button', { name: /Add Trio Combo/i });
    fireEvent.click(comboBtns[0]);

    expect(
      screen.getByRole('button', { name: /Open shopping cart with 1 items/i })
    ).toBeInTheDocument();
  });

  it('validates B2B wholesale quote inputs before allowing submission', () => {
    render(<B2BSection />);

    fireEvent.click(screen.getByRole('button', { name: /Submit Bulk Quote via WhatsApp/i }));

    expect(screen.getByText(/Enter a valid 10-digit Indian mobile number/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
  });

  it('displays the FSSAI license number, Head Office, and SEO product links in Footer', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>
    );
    expect(screen.getByText(/11526099000148/)).toBeInTheDocument();
    expect(screen.getByText(/Gurudev Shopping Plaza/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tomato Powder' })).toHaveAttribute(
      'href',
      '/products/tomato-powder'
    );
  });

  it('renders redesigned HomePage with multi-category hero and interactive culinary use matrix', () => {
    render(
      <MemoryRouter>
        <CartProvider initialItems={[]}>
          <HomePage onOpenCart={vi.fn()} />
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Real Indian produce,\s*dried at peak harvest/i
    );
    expect(screen.getByRole('link', { name: /Shop All 15 Powders/i })).toHaveAttribute('href', '/shop');
    expect(screen.getByRole('tab', { name: /Smoothies & Teas/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /Smoothies & Teas/i }));
    expect(screen.getByRole('heading', { name: 'Amla Powder', level: 3 })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Trusted by Home Cooks & Chefs/i })
    ).toBeInTheDocument();
  });
});
