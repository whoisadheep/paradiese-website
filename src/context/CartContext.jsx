import { useEffect, useMemo, useReducer } from 'react';
import { calculateCartSummary } from '../lib/commerce/money';
import { useStore } from './StoreContext';
import {
  CART_STORAGE_KEY,
  CartContext,
  cartReducer,
  readInitialCart,
} from './cartStore';

export function CartProvider({ children, initialItems }) {
  const { products: liveProducts, source } = useStore();
  const [items, dispatch] = useReducer(
    cartReducer,
    initialItems,
    (provided) => (Array.isArray(provided) ? provided : readInitialCart())
  );

  useEffect(() => {
    if (source === 'postgres' && Array.isArray(liveProducts) && liveProducts.length > 0) {
      dispatch({ type: 'RECONCILE_CATALOG', payload: liveProducts });
    }
  }, [source, liveProducts]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const payload = {
        version: 1,
        items,
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota / private mode storage errors safely
    }
  }, [items]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onStorage = (e) => {
      if (e.key === CART_STORAGE_KEY) {
        dispatch({ type: 'SYNC_CART', payload: readInitialCart() });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const summary = useMemo(() => calculateCartSummary(items), [items]);

  const value = useMemo(
    () => ({
      items,
      itemCount: summary.totalQuantity,
      summary,
      addItem: (item) => dispatch({ type: 'ADD_ITEM', payload: item }),
      updateQuantity: (sku, quantity) =>
        dispatch({ type: 'UPDATE_QUANTITY', payload: { sku, quantity } }),
      removeItem: (sku) => dispatch({ type: 'REMOVE_ITEM', payload: { sku } }),
      clearCart: () => dispatch({ type: 'CLEAR_CART' }),
    }),
    [items, summary]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
