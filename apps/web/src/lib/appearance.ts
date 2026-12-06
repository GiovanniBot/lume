import { useSyncExternalStore } from 'react';

/** "Aparência" in Configurações: follow the system, or always light, or always dark. Kept on this device only. */
export type Appearance = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

/** The same key and colours as the inline script in index.html, which applies the theme before the first paint. */
export const APPEARANCE_KEY = 'lume:appearance';
export const THEME_COLOR: Record<Theme, string> = { light: '#FFF6EB', dark: '#241815' };

const DARK_QUERY = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

function isAppearance(value: unknown): value is Appearance {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function readAppearance(): Appearance {
  try {
    const stored = localStorage.getItem(APPEARANCE_KEY);
    return isAppearance(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** The theme an appearance resolves to, given whether the system prefers dark. */
export function resolveTheme(appearance: Appearance, systemDark: boolean): Theme {
  if (appearance === 'system') return systemDark ? 'dark' : 'light';
  return appearance;
}

function systemPrefersDark(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

/** Puts a theme on the page: the attribute the tokens follow, shadcn's `.dark`, `color-scheme` and the browser bar colour. */
export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  if (theme === 'dark') root.setAttribute('data-lume-theme', 'dark');
  else root.removeAttribute('data-lume-theme');
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
}

export function currentTheme(): Theme {
  return resolveTheme(readAppearance(), systemPrefersDark());
}

export function setAppearance(appearance: Appearance): void {
  try {
    if (appearance === 'system') localStorage.removeItem(APPEARANCE_KEY);
    else localStorage.setItem(APPEARANCE_KEY, appearance);
  } catch {
    // Private mode or storage full: the choice still applies to this visit.
  }
  memory = appearance;
  applyTheme(resolveTheme(appearance, systemPrefersDark()));
  for (const listener of listeners) listener();
}

let memory: Appearance | null = null;
const read = () => memory ?? readAppearance();

/**
 * Keeps the theme in step with the system while the choice is "Sistema", and with other tabs of the app.
 * Called once at start-up (main.tsx).
 */
export function watchAppearance(): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const onSystem = () => {
    if (read() === 'system') applyTheme(resolveTheme('system', media.matches));
    for (const listener of listeners) listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== APPEARANCE_KEY) return;
    memory = null;
    applyTheme(currentTheme());
    for (const listener of listeners) listener();
  };
  media.addEventListener('change', onSystem);
  window.addEventListener('storage', onStorage);
  applyTheme(currentTheme());
  return () => {
    media.removeEventListener('change', onSystem);
    window.removeEventListener('storage', onStorage);
  };
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The learner's appearance choice. */
export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, read, () => 'system');
}

/** The theme on screen now ("Sistema" resolved), for things drawn outside CSS such as the confetti. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, currentTheme, () => 'light');
}
