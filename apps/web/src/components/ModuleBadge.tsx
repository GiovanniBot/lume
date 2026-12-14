import type { Track } from '@lume/core';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { MODULE_TINTS } from '../lib/identity';
import { ModuleIcon } from './ModuleIcon';

/**
 * "Módulo · Conceito" as an outline pill in the module's colour, with its logo: the question's concept in the review,
 * the base's and the exercise's place in the map.
 */
export function ModuleBadge({ track, children, className }: { track: Track; children: ReactNode; className?: string }) {
  const tint = MODULE_TINTS[track];
  return (
    // Never wider than its row: a long "Módulo · Conceito" ends in "…" instead of scrolling the page sideways.
    <Badge variant="outline" className={cn('max-w-full min-w-0 gap-1.5 pl-2.5', tint.edge, tint.ink, className)}>
      <ModuleIcon track={track} size={13} variant="bare" className="shrink-0" />
      <span className="min-w-0 truncate">{children}</span>
    </Badge>
  );
}
