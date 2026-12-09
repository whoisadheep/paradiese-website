import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../src/context/CartContext';
import ProductDetailPage from '../../src/pages/ProductDetailPage';
import CartDrawer from '../../src/components/CartDrawer';

vi.mock('lenis/react', () => ({
  useLenis: () => null,
}));

describe('Dedicated /products/:slug PDP & CartDrawer Cross-Sells', () => {
  it('renders dedicated PDP with Best Value 500g highlight, per-100g pricing, and Add to Cart', () => {
    render(
      <MemoryRouter initialEntries={['/products/tomato-powder']}>
        <CartProvider initialItems={[]}>
          <Routes>
            <Route
              path="/products/:slug"
              element={<ProductDetailPage onOpenCart={vi.fn()} />}
            />
          </Routes>
          <CartDrawer open={true} onClose={vi.fn()} />
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Tomato Powder', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Best Value')).toBeInTheDocument();
    expect(screen.getByText(/Effective rate:/i)).toBeInTheDocument();

    const addButtons = screen.getAllByRole('button', { name: /Add to Cart/i });
    fireEvent.click(addButtons[0]);

    // CartDrawer shows subtotal and Goal-Gradient cross-sell section when below ₹999
    expect(screen.getByText('Complete Your Pantry')).toBeInTheDocument();
  });

  it('renders graceful not-found state for unknown product slug', () => {
    render(
      <MemoryRouter initialEntries={['/products/unknown-spice']}>
        <CartProvider initialItems={[]}>
          <Routes>
            <Route path="/products/:slug" element={<ProductDetailPage />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Product not found' })).toBeInTheDocument();
  });
});
