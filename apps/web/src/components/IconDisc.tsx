import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

/** The icon of a state card: it springs in once (not under reduced motion). */
export function IconDisc({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <span className="grid size-[52px] flex-none place-items-center rounded-full bg-accent text-primary" aria-hidden>
      <motion.span
        className="grid"
        initial={reduce ? false : { scale: 0.5, rotate: -25, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 14, delay: 0.15 }}
      >
        {children}
      </motion.span>
    </span>
  );
}
