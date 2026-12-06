import type { Track } from '@lume/core';
import { cn } from '@/lib/utils';
import { MODULE_TINTS } from '../lib/identity';
import { TRACK_ICONS } from '../lib/trackIcons';
import { TRACK_LOGOS } from '../lib/trackLogos';

interface ModuleIconProps {
  track: Track;
  /** The mark's size in px. The disc's own size comes from `className` (default `size-10`). */
  size?: number;
  /** `disc`: the mark on the module's soft tint; `bare`: the mark alone, in the module colour. */
  variant?: 'disc' | 'bare';
  className?: string;
}

/**
 * A module's identity: its technology's logo (or its lucide icon) in the module colour, the same everywhere.
 * Decorative: the module's name always sits beside it.
 */
export function ModuleIcon({ track, size = 20, variant = 'disc', className }: ModuleIconProps) {
  const tint = MODULE_TINTS[track];
  const logo = TRACK_LOGOS[track];
  const Icon = TRACK_ICONS[track];
  // A filled logo reads heavier than a stroked icon: a little smaller looks the same size.
  const logoSize = Math.round(size * 0.85);
  const mark = logo ? (
    <svg viewBox="0 0 24 24" width={logoSize} height={logoSize} fill="currentColor" focusable="false">
      <path d={logo.path} />
    </svg>
  ) : (
    <Icon size={size} />
  );
  return (
    <span
      className={cn(
        variant === 'disc' ? 'grid size-10 flex-none place-items-center rounded-lg' : 'inline-flex flex-none items-center',
        variant === 'disc' && tint.soft,
        tint.mark,
        className,
      )}
      aria-hidden
    >
      {mark}
    </span>
  );
}
