import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { products as fallbackProducts } from '../data/products';
import { DEFAULT_STORE_SETTINGS } from '../lib/commerce/storeDefaults';

const StoreContext = createContext({
  products: fallbackProducts,
  settings: DEFAULT_STORE_SETTINGS,
  source: 'static',
  refreshStore: async () => {},
});

export function StoreProvider({ children }) {
  const [products, setProducts] = useState(fallbackProducts);
  const [settings, setSettings] = useState(DEFAULT_STORE_SETTINGS);
  const [source, setSource] = useState('static');

  const refreshStore = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    try {
      const res = await fetch('/api/products', { headers: { Accept: 'application/json' } });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data && Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
        setSource(data.source || 'postgres');
      }
      if (data?.settings && typeof data.settings === 'object') {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
    } catch {
      // Fall back seamlessly to static catalog defaults if offline/test env
    }
  }, []);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  const value = useMemo(
    () => ({
      products,
      settings,
      source,
      refreshStore,
    }),
    [products, settings, source, refreshStore]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}
