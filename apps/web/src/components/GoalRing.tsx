import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/lib/utils';
import { EASE_LUME } from '../lib/motion';
import { CountUp } from './CountUp';

const SIZE = 72;
const STROKE = 6;
const RADIUS = (SIZE - STROKE) / 2;

/** Today's goal as a ring in the action colour that fills from empty when it appears: "3 de 10" in the middle. */
export function GoalRing({ done, goal, className }: { done: number; goal: number; className?: string }) {
  const reduce = useReducedMotion();
  const progress = goal > 0 ? Math.min(1, done / goal) : 0;
  return (
    <div className={cn('relative grid size-18 flex-none place-items-center', className)} role="img" aria-label={`Meta de hoje: ${done} de ${goal}`}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" strokeWidth={STROKE} className="stroke-raised" />
        <motion.circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          strokeWidth={STROKE}
          strokeLinecap="round"
          className="stroke-primary"
          // A zero-length arc with round caps would still draw a dot.
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: progress, opacity: progress > 0 ? 1 : 0 }}
          transition={{ duration: 0.6, ease: EASE_LUME }}
        />
      </svg>
      <span className="relative flex flex-col items-center leading-none" aria-hidden>
        <CountUp value={done} className="text-lg font-extrabold" />
        <span className="mt-0.5 text-xs font-bold text-muted-foreground">de {goal}</span>
      </span>
    </div>
  );
}
