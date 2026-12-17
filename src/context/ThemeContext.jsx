import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export const THEME_STORAGE_KEY = 'paradiese_theme_v1';
const THEME_META_COLOR = {
  light: '#123F2A',
  dark: '#071910',
};
const LIQUID_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const LIQUID_DURATION_MS = 640;

const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  setTheme: () => {},
  toggleTheme: () => {},
});

/**
 * Resolve persisted theme synchronously before initial paint (avoids light/dark flash).
 * @returns {'light' | 'dark'}
 */
export function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage?.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Ignore restricted storage environments cleanly
  }
  return 'light';
}

/**
 * Apply active theme class, data attribute, storage, and mobile browser theme-color.
 * @param {'light' | 'dark'} nextTheme
 */
export function applyThemeToDocument(nextTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', nextTheme === 'dark');
  root.dataset.theme = nextTheme;

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', THEME_META_COLOR[nextTheme] || THEME_META_COLOR.light);
  }

  try {
    window.localStorage?.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch {
    // Ignore restricted storage environments cleanly
  }
}

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function resolveOriginCoordinates(source) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  let el = null;
  if (source?.currentTarget instanceof Element) {
    el = source.currentTarget;
  } else if (source?.target instanceof Element) {
    el = source.target.closest('button') || source.target;
  } else if (source instanceof Element) {
    el = source;
  }

  if (el) {
    const rect = el.getBoundingClientRect();
    const x = Math.round(rect.left + rect.width / 2);
    const y = Math.round(rect.top + rect.height / 2);
    const startRadius = Math.max(16, Math.round(Math.max(rect.width, rect.height) / 2));
    if (x > 0 || y > 0) {
      return { x, y, startRadius };
    }
  }

  if (typeof source?.clientX === 'number' && typeof source?.clientY === 'number' && (source.clientX > 0 || source.clientY > 0)) {
    return { x: Math.round(source.clientX), y: Math.round(source.clientY), startRadius: 18 };
  }

  return { x: Math.round(vw - 56), y: 40, startRadius: 18 };
}

function spawnLiquidWaveRing({ x, y, endRadius, nextTheme, activeWavesRef }) {
  if (typeof document === 'undefined' || !document.body) return () => {};

  const diameter = endRadius * 2;
  const ring = document.createElement('div');
  ring.setAttribute('aria-hidden', 'true');
  ring.className = `theme-liquid-wave theme-liquid-wave--${nextTheme}`;
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.width = `${diameter}px`;
  ring.style.height = `${diameter}px`;
  document.body.appendChild(ring);
  activeWavesRef.current.add(ring);

  let anim = null;
  if (typeof ring.animate === 'function') {
    anim = ring.animate(
      [
        {
          transform: 'translate(-50%, -50%) scale(0.03)',
          opacity: 0.9,
        },
        {
          transform: 'translate(-50%, -50%) scale(0.62)',
          opacity: 0.55,
          offset: 0.55,
        },
        {
          transform: 'translate(-50%, -50%) scale(1.06)',
          opacity: 0,
        },
      ],
      {
        duration: LIQUID_DURATION_MS + 60,
        easing: LIQUID_EASE,
        fill: 'forwards',
      }
    );
  }

  const cleanup = () => {
    if (ring.parentNode) ring.parentNode.removeChild(ring);
    activeWavesRef.current.delete(ring);
  };

  if (anim?.finished) {
    anim.finished.then(cleanup, cleanup);
  } else {
    setTimeout(cleanup, LIQUID_DURATION_MS + 80);
  }

  return () => {
    anim?.cancel?.();
    cleanup();
  };
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => getInitialTheme());
  const themeRef = useRef(theme);
  const activeWavesRef = useRef(new Set());
  const transitionSeqRef = useRef(0);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme) => {
    const resolved = nextTheme === 'dark' ? 'dark' : 'light';
    themeRef.current = resolved;
    setThemeState(resolved);
    applyThemeToDocument(resolved);
  }, []);

  const toggleTheme = useCallback(
    (sourceEvent) => {
      const nextTheme = themeRef.current === 'dark' ? 'light' : 'dark';
      const seq = ++transitionSeqRef.current;

      // Clear any leftover liquid rings if user clicks rapidly in succession
      for (const node of activeWavesRef.current) {
        if (node.parentNode) node.parentNode.removeChild(node);
      }
      activeWavesRef.current.clear();

      if (typeof document === 'undefined' || prefersReducedMotion()) {
        setTheme(nextTheme);
        return;
      }

      const { x, y, startRadius } = resolveOriginCoordinates(sourceEvent);
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const endRadius = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)));

      // Tier 1: Native View Transitions API — spreads the actual rendered new theme like liquid from the button
      if (typeof document.startViewTransition === 'function') {
        const root = document.documentElement;
        root.dataset.themeTransition = nextTheme;
        const removeRing = spawnLiquidWaveRing({
          x,
          y,
          endRadius,
          nextTheme,
          activeWavesRef,
        });

        let transition;
        try {
          transition = document.startViewTransition(() => {
            flushSync(() => {
              themeRef.current = nextTheme;
              setThemeState(nextTheme);
              applyThemeToDocument(nextTheme);
            });
          });
        } catch {
          delete root.dataset.themeTransition;
          removeRing();
          setTheme(nextTheme);
          return;
        }

        if (transition?.ready && typeof root.animate === 'function') {
          transition.ready
            .then(() => {
              if (transitionSeqRef.current !== seq) return;
              root.animate(
                {
                  clipPath: [
                    `circle(${startRadius}px at ${x}px ${y}px)`,
                    `circle(${endRadius}px at ${x}px ${y}px)`,
                  ],
                },
                {
                  duration: LIQUID_DURATION_MS,
                  easing: LIQUID_EASE,
                  fill: 'both',
                  pseudoElement: '::view-transition-new(root)',
                }
              );
            })
            .catch(() => {});
        }

        const finishCleanup = () => {
          if (transitionSeqRef.current === seq) {
            delete root.dataset.themeTransition;
          }
          removeRing();
        };

        if (transition?.finished) {
          transition.finished.then(finishCleanup, finishCleanup);
        } else {
          setTimeout(finishCleanup, LIQUID_DURATION_MS + 80);
        }
        return;
      }

      // Tier 2 Fallback (e.g. older browsers / jsdom): GPU scale/opacity liquid flood overlay
      if (!document.body) {
        setTheme(nextTheme);
        return;
      }

      const diameter = endRadius * 2;
      const wash = document.createElement('div');
      wash.setAttribute('aria-hidden', 'true');
      wash.className = `theme-liquid-fallback theme-liquid-fallback--${nextTheme}`;
      wash.style.left = `${x}px`;
      wash.style.top = `${y}px`;
      wash.style.width = `${diameter}px`;
      wash.style.height = `${diameter}px`;
      document.body.appendChild(wash);
      activeWavesRef.current.add(wash);

      const scaleStart = Math.max(0.02, startRadius / endRadius);
      let anim = null;
      if (typeof wash.animate === 'function') {
        anim = wash.animate(
          [
            { transform: `translate(-50%, -50%) scale(${scaleStart})`, opacity: 0.96 },
            { transform: 'translate(-50%, -50%) scale(1.04)', opacity: 0.9, offset: 0.62 },
            { transform: 'translate(-50%, -50%) scale(1.08)', opacity: 0 },
          ],
          {
            duration: LIQUID_DURATION_MS,
            easing: LIQUID_EASE,
            fill: 'forwards',
          }
        );
      }

      // Flip underlying palette right as the liquid front crosses mid-viewport
      const switchTimer = setTimeout(() => {
        if (transitionSeqRef.current === seq) {
          setTheme(nextTheme);
        }
      }, 170);

      const cleanupWash = () => {
        clearTimeout(switchTimer);
        if (wash.parentNode) wash.parentNode.removeChild(wash);
        activeWavesRef.current.delete(wash);
      };

      if (anim?.finished) {
        anim.finished.then(cleanupWash, cleanupWash);
      } else {
        setTheme(nextTheme);
        setTimeout(cleanupWash, LIQUID_DURATION_MS);
      }
    },
    [setTheme]
  );

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === 'dark',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
