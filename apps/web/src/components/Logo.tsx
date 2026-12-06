import { cn } from '@/lib/utils';
import { LumeMascot } from './mascot/LumeMascot';
import type { MascotState } from './mascot/mascotStates';

interface LogoProps {
  /** The mascot's size in px (32 at least: the smallest the mascot is drawn). */
  size?: number;
  /** Shows the wordmark "lume" next to the mascot. */
  withName?: boolean;
  /** The mascot to show: the learner's current evolution stage where it is known, else "oi". */
  state?: MascotState;
  className?: string;
}

/**
 * The Lume brand: the mascot, still, and the wordmark "lume" (always lowercase, Fredoka 700, tracking −0.055em).
 * Without the name it is the mascot alone, labelled "Lume" for screen readers.
 */
export function Logo({ size = 40, withName = false, state = 'oi', className }: LogoProps) {
  const mark = <LumeMascot state={state} size={Math.max(32, size)} motion="off" alt={withName ? '' : 'Lume'} />;
  if (!withName) return <span className={cn('inline-flex', className)}>{mark}</span>;
  return (
    <span className={cn('inline-flex items-center', className)} style={{ gap: size * 0.25 }}>
      {mark}
      <span className="font-brand leading-none" style={{ fontSize: size * 0.85 }}>
        lume
      </span>
    </span>
  );
}
