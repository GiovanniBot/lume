import { useEffect, useState } from 'react';

/**
 * `on`, but only once it has stayed on for `delayMs`: for showing "still working" without a flash when the work is
 * quick. Turns off at once. Presentation only; nothing should wait on it.
 */
export function useDelayedFlag(on: boolean, delayMs: number): boolean {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(() => setLate(true), delayMs);
    return () => {
      window.clearTimeout(timer);
      setLate(false);
    };
  }, [on, delayMs]);
  return on && late;
}
