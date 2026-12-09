import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CartProvider } from '../../src/context/CartContext';
import { CART_STORAGE_KEY, useCart } from '../../src/context/cartStore';

const SAMPLE_TOMATO = {
  productId: 'tomato-powder',
  sku: 'PRD-TOM-100G',
  name: 'Tomato Powder',
  variantLabel: '100 g',
  quantity: 2,
  unitPricePaise: 14900,
  gstRatePercent: 5,
  image: '/images/products/tomato-showcase.webp',
};

const SAMPLE_MORINGA = {
  productId: 'moringa-powder',
  sku: 'PRD-MOR-500G',
  name: 'Moringa Powder',
  variantLabel: '500 g',
  quantity: 1,
  unitPricePaise: 49900,
  gstRatePercent: 5,
  image: '/images/products/moringa-showcase.webp',
};

function renderCartHook(initialItems) {
  return renderHook(() => useCart(), {
    wrapper: ({ children }) => <CartProvider initialItems={initialItems}>{children}</CartProvider>,
  });
}

describe('CartContext State & Storage Resilience', () => {
  it('adds, merges, clamps, updates, removes, and clears items cleanly', () => {
    const { result } = renderCartHook([]);

    act(() => {
      result.current.addItem(SAMPLE_TOMATO);
      result.current.addItem(SAMPLE_MORINGA);
    });

    expect(result.current.items).toHaveLength(2);
    expect(result.current.itemCount).toBe(3);
    expect(result.current.summary.grandTotalPaise).toBe(14900 * 2 + 49900);

    // Adding same SKU merges quantity
    act(() => {
      result.current.addItem({ ...SAMPLE_TOMATO, quantity: 3 });
    });
    expect(result.current.items.find((i) => i.sku === SAMPLE_TOMATO.sku)?.quantity).toBe(5);

    // Quantity clamps at 99
    act(() => {
      result.current.updateQuantity(SAMPLE_TOMATO.sku, 500);
    });
    expect(result.current.items.find((i) => i.sku === SAMPLE_TOMATO.sku)?.quantity).toBe(99);

    // Setting quantity to 0 removes the item
    act(() => {
      result.current.updateQuantity(SAMPLE_TOMATO.sku, 0);
    });
    expect(result.current.items).toHaveLength(1);

    act(() => {
      result.current.removeItem(SAMPLE_MORINGA.sku);
    });
    expect(result.current.items).toHaveLength(0);

    act(() => {
      result.current.addItem(SAMPLE_TOMATO);
      result.current.clearCart();
    });
    expect(result.current.items).toHaveLength(0);
  });

  it('recovers gracefully from corrupt or tampered localStorage JSON', () => {
    window.localStorage.setItem(CART_STORAGE_KEY, '{corrupt json');
    const { result: r1 } = renderCartHook();
    expect(r1.current.items).toEqual([]);

    window.localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ version: 1, items: [{ sku: 'BAD', quantity: -5 }], updatedAt: 'now' })
    );
    const { result: r2 } = renderCartHook();
    expect(r2.current.items).toEqual([]);
  });

  it('ignores malformed addItem payloads', () => {
    const { result } = renderCartHook([]);
    act(() => {
      result.current.addItem({ sku: 'INVALID', quantity: -10 });
    });
    expect(result.current.items).toEqual([]);
  });
});
