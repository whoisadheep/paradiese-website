import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../src/context/CartContext';
import Navbar from '../../src/components/Navbar';
import ProductGrid from '../../src/components/ProductGrid';
import B2BSection from '../../src/components/B2BSection';
import Footer from '../../src/components/Footer';
import { products } from '../../src/data/products';

vi.mock('lenis/react', () => ({
  useLenis: () => null,
}));

describe('Storefront E-Commerce UI Integration', () => {
  it('updates navbar cart badge count when Quick Add is clicked on a product card', () => {
    render(
      <CartProvider initialItems={[]}>
        <Navbar />
        <ProductGrid onSelectProduct={vi.fn()} />
      </CartProvider>
    );

    const cartBtn = screen.getByRole('button', { name: /Open shopping cart with 0 items/i });
    expect(cartBtn).toBeInTheDocument();

    const addButtons = screen.getAllByRole('button', { name: /Add 100 g/i });
    expect(addButtons.length).toBe(products.length);

    fireEvent.click(addButtons[0]);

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

  it('displays the FSSAI license number and Head Office details in Footer', () => {
    render(<Footer />);
    expect(screen.getByText(/11526099000148/)).toBeInTheDocument();
    expect(screen.getByText(/Gurudev Shopping Plaza/i)).toBeInTheDocument();
  });
});
