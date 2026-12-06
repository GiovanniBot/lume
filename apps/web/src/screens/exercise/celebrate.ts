/** A small burst of Lume-coloured confetti from the bottom of the screen. Nothing under reduced motion. */
export async function celebrate(): Promise<void> {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  await confetti({
    particleCount: 80,
    spread: 75,
    startVelocity: 38,
    ticks: 160,
    scalar: 0.9,
    origin: { x: 0.5, y: 0.85 },
    colors: ['#ffb347', '#ffd08a', '#ff9f2e', '#6fcf97', '#f5efe6'],
    disableForReducedMotion: true,
  });
}
