import { TRACK_META, type Track } from '@lume/core';
import { Briefcase, Layers, MonitorSmartphone, Server, Sprout, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Trail, TrailId } from '../lib/trails';
import { TRACK_ICONS } from '../lib/trackIcons';

const TRAIL_ICONS: Record<TrailId, LucideIcon> = {
  'from-zero': Sprout,
  'front-end': MonitorSmartphone,
  'back-end': Server,
  'full-stack': Layers,
  'first-job': Briefcase,
};

/** How many module chips show before "+N". */
const CHIPS_SHOWN = 6;

/** A trail's modules as chips (icon + title), in order; past six, a "+N" button shows the rest in place. */
export function ModuleChips({ tracks, label = 'Módulos', collapse = true }: { tracks: readonly Track[]; label?: string; collapse?: boolean }) {
  const [open, setOpen] = useState(false);
  const shown = collapse && !open ? tracks.slice(0, CHIPS_SHOWN) : tracks;
  const hidden = tracks.length - shown.length;
  return (
    <ul className="flex flex-wrap gap-2" aria-label={label}>
      {shown.map((track) => {
        const Icon = TRACK_ICONS[track];
        return (
          <li key={track} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-border bg-raised px-3 py-1 text-sm font-semibold">
            <Icon size={16} className="text-primary" aria-hidden />
            {TRACK_META[track].title}
          </li>
        );
      })}
      {hidden > 0 && (
        <li>
          <button
            type="button"
            onClick={() => setOpen(true)}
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
  /** A pill on the right ("Atual", "Selecionada"); the card is lit when set. */
  pill?: ReactNode;
  /** The card's action ("Usar esta trilha") and whatever opens under it (the inline confirmation). */
  children?: ReactNode;
}

/** A ready-made trail: icon, title, description, "N módulos · M conceitos", its modules, and an action. */
export function TrailCard({ trail, concepts, pill, children }: TrailCardProps) {
  const Icon = TRAIL_ICONS[trail.id];
  const titleId = `trilha-${trail.id}`;
  const count = trail.tracks.length;
  return (
    <Card
      as="article"
      aria-labelledby={titleId}
      className={cn('h-full border-[1.5px] transition-[border-color,background-color,box-shadow] duration-200 ease-lume', pill && 'border-primary shadow-glow-select')}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-accent text-primary" aria-hidden>
          <Icon size={20} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 id={titleId} className="text-base leading-[1.3]">
            {trail.title}
          </h3>
          <p className="text-sm text-muted-foreground">{trail.description}</p>
        </div>
        {pill}
      </div>
      <p className="text-sm font-semibold text-muted-foreground tabular-nums">
        {count} {count === 1 ? 'módulo' : 'módulos'}
        {concepts !== undefined && ` · ${concepts} conceitos`}
      </p>
      <ModuleChips tracks={trail.tracks} label={`Módulos de ${trail.title}`} />
      {children && <div className="mt-auto flex flex-col gap-3 pt-1">{children}</div>}
    </Card>
  );
}
