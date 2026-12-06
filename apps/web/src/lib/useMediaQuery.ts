import { useSyncExternalStore } from 'react';

/** Matches the `lg` breakpoint: the sidebar layout. */
export const DESKTOP_QUERY = '(min-width: 1024px)';

/** Whether a media query matches now, updating when it changes (window resize, rotation). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useIsDesktop = () => useMediaQuery(DESKTOP_QUERY);
