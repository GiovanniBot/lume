import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { POP } from '../lib/motion';

/**
 * The streak as a pill: a small ember and the day count. Not a flame: the mascot is the flame, and there is one
 * flame per context. The ember glows when there is a streak and is an empty ring when there isn't; the number
 * pops when it changes.
 */
export function StreakPill({ days, className }: { days: number; className?: string }) {
  const lit = days > 0;
  return (
    <div
      className={cn(
        'inline-flex min-h-9 flex-none items-center gap-2 rounded-full border border-border bg-card py-1.5 pr-3.5 pl-2.5 font-bold text-muted-foreground',
        lit && 'border-highlight-border bg-highlight text-foreground',
        className,
      )}
      aria-label={lit ? `Sequência de ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Nenhuma sequência ainda'}
      role="img"
    >
      <span
        className={cn(
          'size-3 flex-none rounded-full',
          lit
            ? 'bg-[radial-gradient(circle_at_50%_35%,var(--lume-mel),var(--lume-laranja)_55%,var(--lume-coral))] shadow-glow-dot'
            : 'border-2 border-mastery-grey',
        )}
        aria-hidden
      />
      {/* Re-mounts (and pops) whenever the number changes. */}
      <motion.span key={days} className="min-w-[1ch] leading-none tabular-nums" initial={lit ? { scale: 0.6 } : false} animate={{ scale: 1 }} transition={POP} aria-hidden>
        {days}
      </motion.span>
      <span className="text-sm leading-none font-bold text-muted-foreground" aria-hidden>
        {days === 1 ? 'dia' : 'dias'}
      </span>
    </div>
  );
}
