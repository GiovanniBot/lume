import { TRACK_META, type Track } from '@lume/core';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { MASTERY_LABELS } from '../../lib/format';
import { TRACK_ICONS } from '../../lib/trackIcons';
import type { TrackProgress } from '../../lib/tracks';

interface TrackCardProps {
  track: Track;
  progress: TrackProgress;
  /** One of the tracks the learner chose to study. */
  chosen: boolean;
}

/** A track in the Mapa list: a card that opens the track's map. */
export function TrackCard({ track, progress, chosen }: TrackCardProps) {
  const Icon = TRACK_ICONS[track];
  const { title, description } = TRACK_META[track];
  const { counts, total } = progress;
  return (
    <Link
      to={`/mapa/${track}`}
      className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 text-foreground no-underline transition-[border-color,translate] duration-200 ease-lume hover:-translate-y-0.5 hover:border-muted-foreground/60"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-10 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
          <Icon size={20} />
        </span>
        {chosen && <Badge>Estudando</Badge>}
      </div>
      <div className="flex flex-col gap-1">
        <h3>{title}</h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-1">
        <MasteryBar counts={counts} className="h-1.5" />
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>
            <strong className="text-foreground tabular-nums">{counts.green}</strong> de {total} conceitos
          </span>
          {(counts.yellow > 0 || counts.red > 0) && (
            <span className="flex items-center gap-3">
              {(['yellow', 'red'] as const).map((color) =>
                counts[color] > 0 ? (
                  <span key={color} className="inline-flex items-center gap-1.5 tabular-nums">
                    <MasteryDot color={color} size={8} />
                    <span className="sr-only">{MASTERY_LABELS[color]}:</span>
                    {counts[color]}
                  </span>
                ) : null,
              )}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
