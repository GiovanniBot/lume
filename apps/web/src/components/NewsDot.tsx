import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

/**
 * The small accent dot on Hoje's nav item while the agent's news is unseen and the learner is elsewhere.
 * It pops in and shrinks away; its meaning is also read out ("novidades") for screen readers.
 */
export function NewsDot({ show, className }: { show: boolean; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.span
          key="dot"
          className={cn('absolute size-2 rounded-full bg-primary shadow-glow-dot', className)}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          exit={{ scale: 0, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
        >
          <span className="sr-only">, novidades</span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}
