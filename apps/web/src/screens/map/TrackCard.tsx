import { TRACK_META, type Track } from '@lume/core';
import { Check, ChevronDown, MapPin } from 'lucide-react';
import { useId, useState } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { RequestBox } from '../../components/AgentRequest';
import { MasteryBar } from '../../components/MasteryBar';
import { MasteryDot } from '../../components/MasteryDot';
import { ModuleIcon } from '../../components/ModuleIcon';
import { MASTERY_LABELS, plural } from '../../lib/format';
import { MODULE_TINTS } from '../../lib/identity';
import type { TrackTrail } from '../../lib/trail';
import type { TrackProgress } from '../../lib/tracks';

interface TrackCardProps {
  track: Track;
  progress: TrackProgress;
  /** Its place and state in the learner's trilha. */
  trail: TrackTrail;
  /** The request for the track's next concepts, when nothing is prepared there and something is left. */
  request?: string;
}

/**
 * A chosen track in the Trilha: its order number, a state pill, mastery and what the agent has prepared there. The
 * title is the link and covers the card; "Pedir ao agente" sits above it and opens the request in place.
 */
export function TrackCard({ track, progress, trail, request }: TrackCardProps) {
  const { title, description } = TRACK_META[track];
  const { counts, total } = progress;
  const { state, order, ready, pathDone, pathTotal } = trail;
  return (
    <article
      className={cn(
        'relative flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-5 transition-[border-color,translate] duration-200 ease-lume has-[a:hover]:-translate-y-0.5 has-[a:hover]:border-muted-foreground/60',
        // The one highlighted track card: where the learner is.
        state === 'current' && 'border-primary shadow-glow-soft has-[a:hover]:border-primary',
        state === 'later' && 'bg-transparent',
      )}
    >
      {/* The module's colour: a thin line along the top edge, and its logo on its tint. */}
      <span className={cn('absolute inset-x-5 -top-px h-[3px] rounded-b-full', MODULE_TINTS[track].fill)} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <ModuleIcon track={track} />
        <StatePill state={state} />
      </div>
      <div className="flex flex-col gap-1">
        <h3>
          <Link
            to={`/mapa/${track}`}
            className="text-foreground no-underline after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-ring focus-visible:after:outline-solid"
          >
            <span className="mr-2 text-muted-foreground tabular-nums">
              {order}
              <span className="sr-only">.</span>
            </span>
            {title}
          </Link>
        </h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-1">
        <MasteryBar counts={counts} className="h-1.5" />
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-muted-foreground">
          <span>
            <strong className="text-foreground tabular-nums">{counts.green}</strong> de {total} conceitos dominados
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
        {pathTotal > 0 && (
          <p className="text-sm text-muted-foreground tabular-nums">
            Caminho: {pathDone} de {pathTotal} {pathTotal === 1 ? 'passo feito' : 'passos feitos'}
          </p>
        )}
        {state !== 'done' && <Readiness ready={ready} request={request} />}
      </div>
    </article>
  );
}

/** The state as a pill; never colour alone: "Atual" and "Concluída" carry an icon, "Depois" has no pill. */
function StatePill({ state }: { state: TrackTrail['state'] }) {
  switch (state) {
    case 'done':
      return (
        <Badge variant="success">
          <Check size={14} aria-hidden />
          Concluída
        </Badge>
      );
    case 'current':
      return (
        <Badge>
          <MapPin size={14} aria-hidden />
          Atual
        </Badge>
      );
    case 'started':
      return <Badge className="bg-raised text-foreground">Em andamento</Badge>;
    case 'next':
      return <Badge variant="outline">A seguir</Badge>;
    case 'later':
      return null;
  }
}

/** "3 passos prontos", or "Nada preparado ainda" with a quiet "Pedir ao agente" that opens the request below. */
function Readiness({ ready, request }: { ready: number; request?: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  if (ready > 0) {
    return <p className="text-sm font-semibold text-foreground">{plural(ready, 'passo pronto', 'passos prontos')}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <p className="text-sm text-muted-foreground">Nada preparado ainda</p>
        {request && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
            className="relative z-1 -mr-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-bold text-foreground transition-colors duration-200 ease-lume hover:text-primary"
          >
            Pedir ao agente
            <ChevronDown size={16} className={cn('transition-transform duration-200 ease-lume', open && 'rotate-180')} aria-hidden />
          </button>
        )}
      </div>
      {request && (
        <div id={panelId} hidden={!open} className="relative z-1">
          {open && <RequestBox text={request} />}
        </div>
      )}
    </div>
  );
}
