import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect } from 'react';
import { cn } from '@/lib/utils';
import { EASE_LUME } from '../lib/motion';

/**
 * A number that counts up from 0 when it appears and rolls to its new value when it changes (600 ms, like a
 * progress fill). Screen readers get the final value only; under reduced motion it just shows it.
 */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const shown = useMotionValue(reduce ? value : 0);
  const rounded = useTransform(shown, (current) => Math.round(current));

  useEffect(() => {
    if (reduce) {
      shown.set(value);
      return;
    }
    const controls = animate(shown, value, { duration: 0.6, ease: EASE_LUME });
    return () => controls.stop();
  }, [value, reduce, shown]);

  return (
    <>
      <motion.span className={cn('tabular-nums', className)} aria-hidden>
        {rounded}
      </motion.span>
      <span className="sr-only">{value}</span>
    </>
  );
}
