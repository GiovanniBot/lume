import { cn } from '@/lib/utils';
import { KIND_ICONS, KIND_TINTS, type Kind } from '../lib/identity';

interface KindIconProps {
  kind: Kind;
  /** The icon's size in px. The disc's own size comes from `className` (default `size-8`). */
  size?: number;
  /** `disc`: the icon on the kind's soft tint; `bare`: the icon alone, in the kind's colour. */
  variant?: 'disc' | 'bare';
  className?: string;
}

/**
 * What a thing is, at a glance: a base (ler), an exercise (praticar), a question, a note, a reinforcement or the
 * agent, each with its own icon and colour everywhere. Decorative: a label always says the same.
 */
export function KindIcon({ kind, size = 16, variant = 'disc', className }: KindIconProps) {
  const tint = KIND_TINTS[kind];
  const Icon = KIND_ICONS[kind];
  return (
    <span
      className={cn(
        variant === 'disc' ? 'grid size-8 flex-none place-items-center rounded-lg' : 'inline-flex flex-none items-center',
        variant === 'disc' && tint.soft,
        tint.mark,
        className,
      )}
      aria-hidden
    >
      <Icon size={size} />
    </span>
  );
}
