import { createContext, useContext } from 'react';
import { cartItemSchema, cartStorageSchema } from '../lib/commerce/schemas';

export const CART_STORAGE_KEY = 'paradiese_cart_v1';
export const MAX_ITEM_QUANTITY = 99;

export const CartContext = createContext(null);

function clampQuantity(qty) {
  return Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.trunc(qty)));
}

export function readInitialCart() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsedJson = JSON.parse(raw);
    const validated = cartStorageSchema.safeParse(parsedJson);
    return validated.success ? validated.data.items : [];
  } catch {
    return [];
  }
}

export function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD_ITEM': {
      const parsed = cartItemSchema.safeParse(action.payload);
      if (!parsed.success) return state;

      const incoming = parsed.data;
      const existingIndex = state.findIndex((item) => item.sku === incoming.sku);

      if (existingIndex === -1) {
        return [...state, { ...incoming, quantity: clampQuantity(incoming.quantity) }];
      }

      return state.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              unitPricePaise: incoming.unitPricePaise,
              quantity: clampQuantity(item.quantity + incoming.quantity),
            }
          : item
      );
    }

    case 'UPDATE_QUANTITY': {
      const { sku, quantity } = action.payload || {};
      if (typeof sku !== 'string' || typeof quantity !== 'number' || !Number.isFinite(quantity)) {
        return state;
      }
      if (quantity <= 0) {
        return state.filter((item) => item.sku !== sku);
      }
      const nextQty = clampQuantity(quantity);
      return state.map((item) => (item.sku === sku ? { ...item, quantity: nextQty } : item));
    }

    case 'REMOVE_ITEM': {
      const { sku } = action.payload || {};
      if (typeof sku !== 'string') return state;
      return state.filter((item) => item.sku !== sku);
    }

    case 'CLEAR_CART': {
      return [];
    }

    default:
      return state;
  }
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider.');
  }
  return ctx;
}
