import { TRACKS, TRACK_META, type Track } from '@lume/core';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TRACK_ICONS } from '../lib/trackIcons';

interface TrackPickerProps {
  value: readonly Track[];
  onChange: (value: Track[]) => void;
  /** `list` keeps one column (inside a sheet); `grid` flows in two and three columns on wider screens. */
  layout?: 'grid' | 'list';
}

/** The tracks as toggle cards, in map order. Selected ones get the same amber treatment as a selected option. */
export function TrackPicker({ value, onChange, layout = 'grid' }: TrackPickerProps) {
  const selected = new Set(value);

  function toggle(track: Track) {
    const next = new Set(selected);
    if (next.has(track)) next.delete(track);
    else next.add(track);
    onChange(TRACKS.filter((id) => next.has(id)));
  }

  return (
    <ul className={cn('grid gap-2', layout === 'grid' && 'md:grid-cols-2 lg:grid-cols-3')} aria-label="Trilhas">
      {TRACKS.map((track) => {
        const Icon = TRACK_ICONS[track];
        const on = selected.has(track);
        return (
          <li key={track} className="flex">
            <button
              type="button"
              aria-pressed={on}
              onClick={() => toggle(track)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg border-[1.5px] border-border bg-card p-3 text-left transition-[border-color,background-color,box-shadow,scale] duration-200 ease-lume hover:border-muted-foreground active:scale-[0.98] active:duration-150',
                on && 'border-primary bg-accent shadow-[0_0_20px_-8px_rgb(255_179_71/0.55)] hover:border-primary',
              )}
            >
              <span className="grid size-10 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
                <Icon size={20} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-bold">{TRACK_META[track].title}</span>
                <span className="line-clamp-2 text-sm text-muted-foreground">{TRACK_META[track].description}</span>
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
          </li>
        );
      })}
    </ul>
  );
}
