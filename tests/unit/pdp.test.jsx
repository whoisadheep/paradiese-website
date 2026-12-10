import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CartProvider } from '../../src/context/CartContext';
import ProductDetailPage from '../../src/pages/ProductDetailPage';
import ShopPage from '../../src/pages/ShopPage';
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
    expect(screen.getByText(/Ingredients & Purity/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated arrival:/i)).toBeInTheDocument();
    expect(screen.getByText(/Included in Trio Saver Kit/i)).toBeInTheDocument();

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

  it('filters ShopPage catalog inline via search keyword and removable active filter chip', () => {
    render(
      <MemoryRouter initialEntries={['/shop']}>
        <CartProvider initialItems={[]}>
          <Routes>
            <Route path="/shop" element={<ShopPage />} />
          </Routes>
        </CartProvider>
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText('Filter catalog by keyword');
    fireEvent.change(searchInput, { target: { value: 'kashmiri' } });

    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 1 product');
    const chip = screen.getByRole('button', { name: /Search:\s*.*kashmiri/i });
    fireEvent.click(chip);
    expect(screen.getByText(/Showing/i)).toHaveTextContent('Showing 15 products');
  });
});
