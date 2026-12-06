import { TRACKS, TRACK_META, type Track } from '@lume/core';
import { Check, CheckCheck, Eye, X } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ModuleIcon } from './ModuleIcon';
import { StableLabel } from './StableLabel';

interface TrackPickerProps {
  value: readonly Track[];
  onChange: (value: Track[]) => void;
  /** `list` keeps one column (inside a sheet); `grid` flows in two and three columns on wider screens. */
  layout?: 'grid' | 'list';
  /** Adds "Ver o que tem" beside each module, to its map (`/mapa/<track>`). */
  browse?: boolean;
}

/** The modules as toggle cards, in map order. Selected ones get the same treatment as a selected option. */
export function TrackPicker({ value, onChange, layout = 'grid', browse = false }: TrackPickerProps) {
  const selected = new Set(value);

  function toggle(track: Track) {
    const next = new Set(selected);
    if (next.has(track)) next.delete(track);
    else next.add(track);
    onChange(TRACKS.filter((id) => next.has(id)));
  }

  const all = value.length === TRACKS.length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {/* A fixed two-digit slot: the count never pushes the words beside it. */}
          <strong className="inline-block min-w-[2ch] text-right font-bold text-foreground tabular-nums">{value.length}</strong> de {TRACKS.length}{' '}
          {value.length === 1 ? 'módulo escolhido' : 'módulos escolhidos'}
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          icon={all ? <X size={16} aria-hidden /> : <CheckCheck size={16} aria-hidden />}
          onClick={() => onChange(all ? [] : [...TRACKS])}
        >
          <StableLabel labels={['Selecionar tudo', 'Limpar seleção']} current={all ? 'Limpar seleção' : 'Selecionar tudo'} />
        </Button>
      </div>
      <ul className={cn('grid gap-2', layout === 'grid' && 'md:grid-cols-2 lg:grid-cols-3')} aria-label="Módulos">
        {TRACKS.map((track) => {
          const on = selected.has(track);
          return (
            // One card: the whole surface toggles the module (the button's hit area is stretched over it), and
            // "Ver o que tem" sits inside, above that area.
            <li
              key={track}
              className={cn(
                'relative flex flex-col gap-2 rounded-lg border-[1.5px] border-border bg-card p-3 transition-[border-color,background-color,box-shadow] duration-200 ease-lume hover:border-muted-foreground',
                on && 'border-primary bg-accent shadow-glow-select hover:border-primary',
              )}
            >
              <div className="flex items-center gap-3">
                <ModuleIcon track={track} />
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(track)}
                  className="min-w-0 flex-1 text-left font-bold leading-snug after:absolute after:inset-0 after:rounded-lg"
                >
                  {TRACK_META[track].title}
                </button>
                <span
                  className={cn(
                    'grid size-6 flex-none place-items-center rounded-full border-2 transition-colors duration-200',
                    on ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                  )}
                  aria-hidden
                >
                  {on && <Check size={14} strokeWidth={3} />}
                </span>
              </div>
              <p className="line-clamp-2 text-sm text-muted-foreground">{TRACK_META[track].description}</p>
              {browse && (
                <Link
                  to={`/mapa/${track}`}
                  className="relative z-10 mt-auto inline-flex min-h-8 items-center gap-1.5 self-start text-sm font-semibold text-muted-foreground no-underline transition-colors duration-200 ease-lume hover:text-foreground"
                  aria-label={`Ver o que tem em ${TRACK_META[track].title}`}
                >
                  <Eye size={16} aria-hidden />
                  Ver o que tem
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
