import { Flame } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

/** The streak: a flame that glows when there is one, quiet (outline, muted) when there isn't. */
export function StreakFlame({ days, className }: { days: number; className?: string }) {
  const lit = days > 0;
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
        <Flame size={22} fill={lit ? 'currentColor' : 'none'} aria-hidden />
      </motion.span>
      <span className="min-w-[1ch] text-lg leading-none">{days}</span>
    </div>
  );
}
