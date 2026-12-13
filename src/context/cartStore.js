import { createContext, useContext } from 'react';
import { comboBundles, products } from '../data/products';
import { cartItemSchema, cartStorageSchema } from '../lib/commerce/schemas';

export const CART_STORAGE_KEY = 'paradiese_cart_v1';
export const MAX_ITEM_QUANTITY = 99;
export const MAX_DISTINCT_CART_LINES = 50;

export const CartContext = createContext(null);

function clampQuantity(qty) {
  return Math.max(1, Math.min(MAX_ITEM_QUANTITY, Math.trunc(qty)));
}

function buildCatalogSkuIndex(catalogProducts = products) {
  const index = new Map();
  for (const prod of catalogProducts) {
    for (const v of prod.variants || []) {
      index.set(v.sku, {
        name: prod.name,
        unitPricePaise: v.pricePaise,
        gstRatePercent: prod.gstRatePercent,
        image: prod.image,
      });
    }
  }
  for (const b of comboBundles) {
    index.set(b.sku, {
      name: b.name,
      unitPricePaise: b.pricePaise,
      gstRatePercent: b.gstRatePercent,
      image: b.image,
    });
  }
  return index;
}

const CATALOG_SKU_INDEX = buildCatalogSkuIndex(products);

export function reconcileCartItems(items, catalogProducts) {
  const skuIndex = catalogProducts ? buildCatalogSkuIndex(catalogProducts) : CATALOG_SKU_INDEX;
  return items
    .map((item) => {
      const live = skuIndex.get(item.sku);
      if (!live) return item;
      return {
        ...item,
        name: live.name,
        unitPricePaise: live.unitPricePaise,
        gstRatePercent: live.gstRatePercent,
        image: live.image,
      };
    })
    .slice(0, MAX_DISTINCT_CART_LINES);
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
    return validated.success ? reconcileCartItems(validated.data.items) : [];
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
        if (state.length >= MAX_DISTINCT_CART_LINES) {
          return state;
        }
        return [...state, { ...incoming, quantity: clampQuantity(incoming.quantity) }];
      }

      return state.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              name: incoming.name,
              unitPricePaise: incoming.unitPricePaise,
              gstRatePercent: incoming.gstRatePercent,
              image: incoming.image,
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

    case 'SYNC_CART': {
      return Array.isArray(action.payload) ? action.payload : state;
    }

    case 'RECONCILE_CATALOG': {
      const catalogProducts = action.payload;
      if (!Array.isArray(catalogProducts) || state.length === 0) return state;
      const next = reconcileCartItems(state, catalogProducts);
      const changed = next.some(
        (item, idx) =>
          item.unitPricePaise !== state[idx]?.unitPricePaise ||
          item.name !== state[idx]?.name ||
          item.image !== state[idx]?.image
      );
      return changed ? next : state;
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
