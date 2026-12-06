import { TRACK_META, type Track } from '@lume/core';
import { Briefcase, Layers, MonitorSmartphone, Server, Sprout, type LucideIcon } from 'lucide-react';
import { animate, useReducedMotion } from 'motion/react';
import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { EASE_LUME } from '../lib/motion';
import type { Trail, TrailId } from '../lib/trails';
import { AREA_TINTS } from '../lib/identity';
import { ModuleIcon } from './ModuleIcon';

const TRAIL_ICONS: Record<TrailId, LucideIcon> = {
  'from-zero': Sprout,
  'front-end': MonitorSmartphone,
  'back-end': Server,
  'full-stack': Layers,
  'first-job': Briefcase,
};

/** How many module chips show before "+N". */
const CHIPS_SHOWN = 6;

/**
 * A trail's modules as chips (icon + title), in order; past six, a "+N" button shows the rest in place, the list
 * growing smoothly to its new height instead of jumping.
 */
export function ModuleChips({ tracks, label = 'Módulos', collapse = true }: { tracks: readonly Track[]; label?: string; collapse?: boolean }) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const reduce = useReducedMotion();
  const shown = collapse && !open ? tracks.slice(0, CHIPS_SHOWN) : tracks;
  const hidden = tracks.length - shown.length;

  function expand() {
    const element = list.current;
    const from = element?.offsetHeight ?? 0;
    // Render the rest now, then grow from the old height to the new one.
    flushSync(() => setOpen(true));
    if (!element || reduce) return;
    const to = element.offsetHeight;
    if (to === from) return;
    element.style.overflow = 'hidden';
    void animate(element, { height: [from, to] }, { duration: 0.25, ease: EASE_LUME }).then(() => {
      element.style.height = '';
      element.style.overflow = '';
    });
  }

  return (
    <ul ref={list} className="flex flex-wrap gap-2" aria-label={label}>
      {shown.map((track) => (
        <li key={track} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-raised px-3 py-1 text-sm font-semibold">
          <ModuleIcon track={track} size={16} variant="bare" />
          {TRACK_META[track].title}
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <button
            type="button"
            onClick={expand}
            className="inline-flex min-h-8 items-center rounded-full border border-dashed border-border px-3 py-1 text-sm font-bold text-muted-foreground transition-colors duration-200 ease-lume hover:border-input hover:text-foreground"
            aria-label={`Ver mais ${hidden} ${hidden === 1 ? 'módulo' : 'módulos'}`}
          >
            +{hidden}
          </button>
        </li>
      )}
    </ul>
  );
}

interface TrailCardProps {
  trail: Trail;
  /** "M conceitos" beside the module count, when known. */
  concepts?: number;
  /** The pill on the right ("Atual", "Selecionada"). Its room is always kept, so lighting a card never rewraps it. */
  pill?: ReactNode;
  /** Shows the pill and lights the card. */
  lit?: boolean;
  /** The card's action ("Usar esta trilha") and whatever opens under it (the inline confirmation). */
  children?: ReactNode;
}

/** A ready-made trail: icon, title, description, "N módulos · M conceitos", its modules, and an action. */
export function TrailCard({ trail, concepts, pill, lit = false, children }: TrailCardProps) {
  const Icon = TRAIL_ICONS[trail.id];
  const titleId = `trilha-${trail.id}`;
  const count = trail.tracks.length;
  return (
    <Card
      as="article"
      aria-labelledby={titleId}
      className={cn('relative h-full border-[1.5px] transition-[border-color,background-color,box-shadow] duration-200 ease-lume', lit && 'border-primary shadow-glow-select')}
    >
      <div className="flex items-start gap-3">
        {/* A trail is a signpost: the Trilhas screen's colour. */}
        <span className={cn('grid size-10 flex-none place-items-center rounded-full', AREA_TINTS.trails.soft, AREA_TINTS.trails.mark)} aria-hidden>
          <Icon size={20} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          {/* The pill sits in the corner, out of the flow: only the title leaves it room, the description runs wide. */}
          <h3 id={titleId} className={cn('text-base leading-[1.3]', pill && 'pr-20')}>
            {trail.title}
          </h3>
          <p className="text-sm text-muted-foreground">{trail.description}</p>
        </div>
      </div>
      {pill && <div className={cn('absolute top-4 right-4 transition-opacity duration-200 ease-lume', !lit && 'invisible opacity-0')}>{pill}</div>}
      <p className="text-sm font-semibold text-muted-foreground tabular-nums">
        {count} {count === 1 ? 'módulo' : 'módulos'}
        {concepts !== undefined && ` · ${concepts} conceitos`}
      </p>
      <ModuleChips tracks={trail.tracks} label={`Módulos de ${trail.title}`} />
      {children && <div className="mt-auto flex flex-col gap-3 pt-1">{children}</div>}
    </Card>
  );
}
