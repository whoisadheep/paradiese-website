import { useEffect } from 'react';
import { applyPageSeo } from '../lib/commerce/seo';

/**
 * Apply route-level SEO tags (title, description, canonical URL, OG, robots)
 * and reset cleanly on unmount.
 */
export function usePageSeo({ title, description, path, image, noindex = false }) {
  useEffect(() => {
    applyPageSeo({ title, description, path, image, noindex });
    return () => {
      applyPageSeo();
    };
  }, [title, description, path, image, noindex]);
}
