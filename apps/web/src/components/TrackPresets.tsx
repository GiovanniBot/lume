import type { Track } from '@lume/core';
import { Check, Layers, Sprout, type LucideIcon } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { TRACK_PRESETS, isPresetSelected, presetSelection, type TrackPresetId } from '../lib/trackPresets';

const PRESET_ICONS: Record<TrackPresetId, LucideIcon> = {
  'from-zero': Sprout,
  'full-stack': Layers,
};

interface TrackPresetsProps {
  value: readonly Track[];
  onChange: (value: Track[]) => void;
  /** `list` stacks the cards (inside a sheet); `grid` puts them side by side from tablets up. */
  layout?: 'grid' | 'list';
  /** `h3` inside a sheet, whose title is already the `h2`. */
  heading?: 'h2' | 'h3';
}

/** "Caminhos prontos": a preset replaces the choice; the one matching it exactly shows as selected. */
export function TrackPresets({ value, onChange, layout = 'grid', heading: Heading = 'h2' }: TrackPresetsProps) {
  const headingId = useId();
  return (
    <section className="flex flex-col gap-2" aria-labelledby={headingId}>
      <Heading id={headingId} className="text-base leading-[1.3] font-bold">
        Caminhos prontos
      </Heading>
      <ul className={cn('grid gap-2', layout === 'grid' && 'md:grid-cols-2')}>
        {TRACK_PRESETS.map((preset) => {
          const Icon = PRESET_ICONS[preset.id];
          const on = isPresetSelected(preset, value);
          const titleId = `${headingId}-${preset.id}`;
          return (
            <li key={preset.id} className="flex">
              <Card
                as="div"
                tone="raised"
                className={cn(
                  'w-full border-[1.5px] transition-[border-color,background-color,box-shadow] duration-200 ease-lume',
                  on && 'border-primary bg-accent shadow-glow-select',
                )}
              >
                <div className="flex flex-1 items-start gap-3">
                  <span className="grid size-10 flex-none place-items-center rounded-full bg-accent text-primary" aria-hidden>
                    <Icon size={20} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span id={titleId} className="font-bold">
                      {preset.title}
                    </span>
                    <span className="text-sm text-muted-foreground">{preset.description}</span>
                  </span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="self-start"
                  aria-pressed={on}
                  aria-describedby={titleId}
                  icon={on ? <Check size={16} strokeWidth={3} aria-hidden /> : undefined}
                  onClick={() => onChange(presetSelection(preset))}
                >
                  {on ? 'Selecionado' : 'Usar este caminho'}
                </Button>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
