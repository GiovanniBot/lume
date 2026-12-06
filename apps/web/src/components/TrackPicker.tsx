import { TRACKS, TRACK_META, type Track } from '@lume/core';
import { Check, CheckCheck, Eye, X } from 'lucide-react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TRACK_ICONS } from '../lib/trackIcons';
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
          const Icon = TRACK_ICONS[track];
          const on = selected.has(track);
          return (
            <li key={track} className="flex gap-2">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(track)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border-[1.5px] border-border bg-card p-3 text-left transition-[border-color,background-color,box-shadow,scale] duration-200 ease-lume hover:border-muted-foreground active:scale-[0.98] active:duration-150',
                  on && 'border-primary bg-accent shadow-glow-select hover:border-primary',
                )}
              >
                <span className="grid size-10 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
                  <Icon size={20} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold">{TRACK_META[track].title}</span>
                  <span className="text-sm text-muted-foreground">{TRACK_META[track].description}</span>
                </span>
                <span
                  className={cn(
                    'grid size-6 flex-none place-items-center rounded-full border-2 transition-colors duration-200',
                    on ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                  )}
                  aria-hidden
                >
                  {on && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
              {browse && (
                <Link
                  to={`/mapa/${track}`}
                  className="grid w-11 flex-none place-items-center rounded-lg border border-border bg-card text-muted-foreground no-underline transition-colors duration-200 ease-lume hover:border-muted-foreground hover:text-foreground"
                  aria-label={`Ver o que tem em ${TRACK_META[track].title}`}
                  title="Ver o que tem"
                >
                  <Eye size={18} aria-hidden />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
