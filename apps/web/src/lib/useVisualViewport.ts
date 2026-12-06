import { useSyncExternalStore } from 'react';

export interface ViewportBox {
  /** Height of what is visible now: smaller while the on-screen keyboard is open. */
  height: number;
  /** How far the visible area's bottom sits above the layout viewport's bottom (the keyboard, on iOS). */
  bottom: number;
}

function subscribe(onChange: () => void) {
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', onChange);
  viewport?.addEventListener('scroll', onChange);
  window.addEventListener('resize', onChange);
  return () => {
    viewport?.removeEventListener('resize', onChange);
    viewport?.removeEventListener('scroll', onChange);
    window.removeEventListener('resize', onChange);
  };
}

// A string snapshot, so React sees a stable value between changes.
function snapshot(): string {
  const viewport = window.visualViewport;
  if (!viewport) return '';
  const bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
  return `${Math.round(viewport.height)}|${Math.round(bottom)}`;
}

/**
 * The part of the screen the learner can see, following the on-screen keyboard, so a bottom sheet with a
 * text box can stay above it. `null` where the browser has no visualViewport.
 */
export function useVisualViewport(): ViewportBox | null {
  const value = useSyncExternalStore(subscribe, snapshot, () => '');
  if (!value) return null;
  const [height, bottom] = value.split('|').map(Number) as [number, number];
  return { height, bottom };
}
