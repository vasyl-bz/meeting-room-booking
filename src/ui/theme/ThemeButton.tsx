import { MoonIcon, SunIcon } from '../shared/icons';
import { useTheme } from './use-theme';

/** Shows and names the theme that a press turns on. */
export function ThemeButton() {
  const [theme, chooseTheme] = useTheme();
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      aria-label={isDark ? 'Включить светлую тему' : 'Включить тёмную тему'}
      onClick={() => chooseTheme(isDark ? 'light' : 'dark')}
      className="grid size-control shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-tint hover:text-accent"
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
