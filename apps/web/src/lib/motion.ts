/** Lume's ease-out (`ease-lume` in CSS), for motion components. */
export const EASE_LUME = [0.2, 0.8, 0.2, 1] as const;

/** A pop for badges, dots and icons that appear: from small to full size, with a little overshoot. */
export const POP = { type: 'spring', stiffness: 520, damping: 24 } as const;

/** Smooth scrolling, unless the device asks for reduced motion. */
export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}
