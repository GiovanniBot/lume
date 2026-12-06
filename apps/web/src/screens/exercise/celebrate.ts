/** Where the burst starts, as fractions of the window (0–1). */
export interface ConfettiOrigin {
  x: number;
  y: number;
}

/** The middle of an element's top part, as a confetti origin; `null` when it is not on screen. */
export function originOf(element: Element | null): ConfettiOrigin | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return {
    x: (rect.left + rect.width / 2) / window.innerWidth,
    y: Math.min(1, (rect.top + Math.min(rect.height, 80) / 2) / window.innerHeight),
  };
}

/** A small burst of Lume-coloured confetti, from `origin` (the bottom of the screen by default). Nothing under reduced motion. */
export async function celebrate(origin: ConfettiOrigin = { x: 0.5, y: 0.85 }): Promise<void> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  await confetti({
    particleCount: 80,
    spread: 75,
    startVelocity: 38,
    ticks: 160,
    scalar: 0.9,
    origin,
    // The Lume palette's illustration colours, readable on both themes.
    colors: ['#FF573D', '#FF8500', '#FFE38A', '#FFCEAE', '#8DE7BB'],
    disableForReducedMotion: true,
  });
}
