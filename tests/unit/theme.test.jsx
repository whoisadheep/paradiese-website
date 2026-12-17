import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { CartProvider } from '../../src/context/CartContext';
import { StoreProvider } from '../../src/context/StoreContext';
import { THEME_STORAGE_KEY, ThemeProvider } from '../../src/context/ThemeContext';
import ThemeToggle from '../../src/components/ThemeToggle';
import Navbar from '../../src/components/Navbar';

function setupMetaThemeTag() {
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#123F2A';
    document.head.appendChild(meta);
  }
  return meta;
}

describe('Dark Mode & Liquid Theme Transition', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.theme;
    delete document.documentElement.dataset.themeTransition;
    setupMetaThemeTag();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.matchMedia;
    delete document.startViewTransition;
    delete document.documentElement.animate;
    document.querySelectorAll('.theme-liquid-wave, .theme-liquid-fallback').forEach((n) => n.remove());
  });

  it('restores saved dark preference from localStorage on initial render', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: /Switch to light mode/i })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      '#071910'
    );
  });

  it('spreads darkness via View Transitions clipPath originating from the toggle button', async () => {
    const rootAnimateMock = vi.fn(() => ({ finished: Promise.resolve() }));
    document.documentElement.animate = rootAnimateMock;

    let resolveReady;
    const readyPromise = new Promise((r) => {
      resolveReady = r;
    });
    let resolveFinished;
    const finishedPromise = new Promise((r) => {
      resolveFinished = r;
    });

    document.startViewTransition = vi.fn((cb) => {
      cb();
      resolveReady();
      return { ready: readyPromise, finished: finishedPromise };
    });

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    const button = screen.getByRole('button', { name: /Switch to dark mode/i });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
      left: 980,
      top: 24,
      width: 40,
      height: 40,
      right: 1020,
      bottom: 64,
      x: 980,
      y: 24,
      toJSON: () => ({}),
    });

    fireEvent.click(button);

    expect(document.startViewTransition).toHaveBeenCalledTimes(1);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.querySelector('.theme-liquid-wave--dark')).toBeInTheDocument();

    await waitFor(() => {
      expect(rootAnimateMock).toHaveBeenCalledTimes(1);
    });

    const [keyframes, options] = rootAnimateMock.mock.calls[0];
    expect(options.pseudoElement).toBe('::view-transition-new(root)');
    expect(keyframes.clipPath[0]).toMatch(/^circle\(20px at 1000px 44px\)$/);
    expect(keyframes.clipPath[1]).toMatch(/^circle\(\d+px at 1000px 44px\)$/);

    resolveFinished();
    await waitFor(() => {
      expect(document.querySelector('.theme-liquid-wave')).not.toBeInTheDocument();
      expect(document.documentElement.dataset.themeTransition).toBeUndefined();
    });
  });

  it('toggles theme cleanly without liquid spatial wave when prefers-reduced-motion is enabled', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    });

    document.startViewTransition = vi.fn();

    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    );

    const btn = screen.getByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(btn);

    expect(document.startViewTransition).not.toHaveBeenCalled();
    expect(document.querySelector('.theme-liquid-wave')).not.toBeInTheDocument();
    expect(document.querySelector('.theme-liquid-fallback')).not.toBeInTheDocument();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('uses fallback GPU overlay cleanly when View Transitions API is unavailable', async () => {
    vi.useFakeTimers();
    try {
      render(
        <ThemeProvider>
          <ThemeToggle />
        </ThemeProvider>
      );

      const btn = screen.getByRole('button', { name: /Switch to dark mode/i });
      fireEvent.click(btn);

      expect(document.querySelector('.theme-liquid-fallback--dark')).toBeInTheDocument();

      await vi.advanceTimersByTimeAsync(750);

      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(document.querySelector('.theme-liquid-fallback')).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('renders ThemeToggle inside Navbar alongside search and cart controls', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <StoreProvider>
            <CartProvider initialItems={[]}>
              <Navbar onOpenCart={() => {}} />
            </CartProvider>
          </StoreProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', { name: /Switch to dark mode/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Search products/i })).toBeInTheDocument();
  });
});
