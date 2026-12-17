import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

/**
 * Tactile theme switcher button that initiates the radial liquid transition from its own bounds.
 */
export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`theme-toggle-btn relative flex items-center justify-center w-10 h-10 rounded-full border border-forest/15 bg-cream/75 hover:bg-cream text-forest overflow-hidden cursor-pointer touch-manipulation active:scale-94 ${className}`}
    >
      <span className="relative flex items-center justify-center w-5 h-5" aria-hidden="true">
        <Sun
          size={18}
          strokeWidth={2}
          className={`theme-toggle-icon absolute transition-[transform,opacity] duration-250 ease-out ${
            isDark
              ? 'opacity-100 scale-100 rotate-0 text-gold'
              : 'opacity-0 scale-75 -rotate-45 pointer-events-none'
          }`}
        />
        <Moon
          size={18}
          strokeWidth={2}
          className={`theme-toggle-icon absolute transition-[transform,opacity] duration-250 ease-out ${
            isDark
              ? 'opacity-0 scale-75 rotate-45 pointer-events-none'
              : 'opacity-100 scale-100 rotate-0 text-forest'
          }`}
        />
      </span>
    </button>
  );
}
