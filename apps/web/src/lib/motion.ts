/** Lume's ease-out (`ease-lume` in CSS), for motion components. */
export const EASE_LUME = [0.2, 0.8, 0.2, 1] as const;

/** A pop for badges, dots and icons that appear: from small to full size, with a little overshoot. */
export const POP = { type: 'spring', stiffness: 520, damping: 24 } as const;

/** Smooth scrolling, unless the device asks for reduced motion. */
export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

/**
 * A theme token (e.g. `--mastery-green`) at some opacity, for Web Animations keyframes, which take resolved
 * colours: read from the page now, so it follows the light or dark theme on screen.
 */
export function tokenColor(token: string, alpha = 1): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim() || 'currentColor';
  return alpha >= 1 ? value : `color-mix(in srgb, ${value} ${Math.round(alpha * 100)}%, transparent)`;
}
