import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import SmartImage from '../../src/components/SmartImage';
import {
  AdminDashboardSkeleton,
  OrderLookupSkeleton,
  PageRouteSkeleton,
} from '../../src/components/Skeleton';

describe('SmartImage & Skeleton Handoff Components', () => {
  it('shows shimmer skeleton until image loads, fades out cleanly, and resets on src change', () => {
    const { rerender } = render(
      <SmartImage src="/images/products/tomato-showcase.webp" alt="Tomato Powder" />
    );

    const skeleton = screen.getByTestId('image-skeleton');
    const img = screen.getByRole('img', { name: 'Tomato Powder' });

    expect(skeleton.className).toContain('opacity-100');
    expect(img.parentElement?.className).toContain('opacity-0');

    fireEvent.load(img);

    expect(skeleton.className).toContain('opacity-0');
    expect(img.parentElement?.className).toContain('opacity-100');

    // Switching src re-engages skeleton shimmer cleanly until the new image finishes loading
    rerender(
      <SmartImage src="/images/products/onion-showcase.webp" alt="Onion Powder" />
    );
    expect(skeleton.className).toContain('opacity-100');
    expect(screen.getByRole('img', { name: 'Onion Powder' }).parentElement?.className).toContain(
      'opacity-0'
    );

    fireEvent.load(screen.getByRole('img', { name: 'Onion Powder' }));
    expect(skeleton.className).toContain('opacity-0');
  });

  it('settles immediately without flash on already-cached images and clears skeleton on error', () => {
    const originalComplete = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete');
    const originalNaturalWidth = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      'naturalWidth'
    );

    try {
      Object.defineProperty(HTMLImageElement.prototype, 'complete', {
        configurable: true,
        get: () => true,
      });
      Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
        configurable: true,
        get: () => 560,
      });

      render(<SmartImage src="/images/cached.webp" alt="Cached Pouch" />);
      expect(screen.getByTestId('image-skeleton').className).toContain('opacity-0');
      expect(screen.getByRole('img', { name: 'Cached Pouch' }).parentElement?.className).toContain(
        'opacity-100'
      );
    } finally {
      if (originalComplete) Object.defineProperty(HTMLImageElement.prototype, 'complete', originalComplete);
      else delete HTMLImageElement.prototype.complete;
      if (originalNaturalWidth) {
        Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', originalNaturalWidth);
      } else {
        delete HTMLImageElement.prototype.naturalWidth;
      }
    }

    render(<SmartImage src="/images/broken.webp" alt="Missing Pouch" />);
    const brokenImg = screen.getByRole('img', { name: 'Missing Pouch' });
    fireEvent.error(brokenImg);
    expect(brokenImg.parentElement?.className).toContain('opacity-100');
  });

  it('renders accessible shaped layout skeletons for route, order lookup, and admin dashboard', () => {
    const { rerender } = render(<PageRouteSkeleton />);
    expect(screen.getByRole('status', { name: /Loading page content/i })).toBeInTheDocument();

    rerender(<OrderLookupSkeleton />);
    expect(screen.getByRole('status', { name: /Loading order details/i })).toBeInTheDocument();

    rerender(<AdminDashboardSkeleton />);
    expect(screen.getByRole('status', { name: /Loading admin metrics/i })).toBeInTheDocument();
  });
});
