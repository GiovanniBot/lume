import { Flame } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';

/**
 * The streak: a flame that glows when there is one, quiet (outline, muted) when there isn't. A lit flame
 * flickers a little every few seconds, like a candle; not under reduced motion.
 */
export function StreakFlame({ days, className }: { days: number; className?: string }) {
  const lit = days > 0;
  const reduce = useReducedMotion();
  const flicker = lit && !reduce;
  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-2 font-extrabold text-muted-foreground',
        lit && 'border-primary/35 text-primary shadow-glow-soft',
        className,
      )}
      aria-label={lit ? `Sequência de ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Nenhuma sequência ainda'}
      role="img"
    >
      <motion.span
        className="grid"
        // Re-mounts (and pulses) whenever the number changes.
        key={days}
        initial={lit ? { scale: 0.7 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 12 }}
      >
        <motion.span
          className="grid origin-bottom"
          animate={flicker ? { scaleY: [1, 1.08, 0.96, 1.04, 1], rotate: [0, -4, 3, -1.5, 0] } : { scaleY: 1, rotate: 0 }}
          transition={flicker ? { duration: 0.9, ease: 'easeInOut', repeat: Infinity, repeatDelay: 4.2, delay: 1.5 } : { duration: 0.2 }}
        >
          <Flame size={22} fill={lit ? 'currentColor' : 'none'} aria-hidden />
        </motion.span>
      </motion.span>
      <span className="min-w-[1ch] text-lg leading-none">{days}</span>
    </div>
  );
}
