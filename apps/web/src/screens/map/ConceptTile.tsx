import type { Concept, MasteryColor, Track } from '@lume/core';
import { BookOpen, Check, CodeXml } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { MasteryDot } from '../../components/MasteryDot';
import { DEPTH_LABELS, MASTERY_LABELS, plural } from '../../lib/format';
import { KIND_TINTS, MODULE_TINTS } from '../../lib/identity';
import type { ConceptMarks } from '../../lib/trail';

const TILE: Record<MasteryColor, string> = {
  grey: 'border-border bg-card text-muted-foreground hover:border-muted-foreground',
  red: 'border-mastery-red/35 bg-mastery-red/10 hover:border-mastery-red/70',
  yellow: 'border-mastery-yellow/35 bg-mastery-yellow/10 hover:border-mastery-yellow/70',
  green: 'border-mastery-green/35 bg-mastery-green/10 hover:border-mastery-green/70',
};

interface ConceptTileProps {
  concept: Concept;
  /** Its module: a prepared concept carries the module's colour on its left edge. */
  track: Track;
  color: MasteryColor;
  /** The recommended next concept of the track (when the path has no step here). */
  next?: boolean;
  /** The concept of the step to continue from, in this track: "Você está aqui". */
  here?: boolean;
  /** What the agent prepared for it: its base, its exercises, whether all is done. */
  marks?: ConceptMarks;
  /** The agent sent new questions or exercises for it, not seen yet. */
  fresh?: boolean;
  onSelect: (conceptId: string) => void;
}

/** Lets long code names such as `Promise.withResolvers` wrap after a dot instead of overflowing. */
function withBreakpoints(title: string) {
  return title.split('.').flatMap((part, index) => (index === 0 ? [part] : [<wbr key={index} />, `.${part}`]));
}

/** A concept on a track map: a small tile tinted by mastery. */
export function ConceptTile({ concept, track, color, next = false, here = false, marks, fresh = false, onSelect }: ConceptTileProps) {
  const depth = concept.depth ? DEPTH_LABELS[concept.depth] : null;
  const lesson = marks !== undefined && marks.lesson !== 'none';
  const exercises = marks?.exercises ?? 0;
  const done = marks?.done ?? false;
  const marked = here || next;
  const label = [
    `${concept.title}: ${MASTERY_LABELS[color]}`,
    depth,
    here ? 'você está aqui' : next && 'próximo passo',
    lesson && 'base pronta',
    exercises > 0 && plural(exercises, 'exercício', 'exercícios'),
    done && 'passos feitos',
    fresh && 'novo do seu agente',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      onClick={() => onSelect(concept.id)}
      aria-label={label}
      className={cn(
        'relative flex h-full min-h-16 w-full flex-col items-start gap-1 rounded-lg border p-3 text-left transition-[border-color,background-color,scale] duration-200 ease-lume active:scale-[0.98] active:duration-150',
        TILE[color],
        marked && 'border-primary shadow-glow-soft hover:border-primary',
      )}
    >
      {/* Something prepared to study here: a short line in the module's colour on the left edge. */}
      {(lesson || exercises > 0) && !marked && (
        <span className={cn('absolute inset-y-3 -left-px w-[3px] rounded-r-full', MODULE_TINTS[track].fill)} aria-hidden />
      )}
      {color !== 'grey' && (
        <span className="absolute top-3 right-3 flex">
          <MasteryDot color={color} size={8} />
        </span>
      )}
      {/* New from the agent: a tiny accent dot on the corner, apart from the mastery dot. */}
      {fresh && (
        <motion.span
          className="absolute -top-1 -right-1 size-2.5 rounded-full bg-primary shadow-glow-dot ring-2 ring-background"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 24 }}
          aria-hidden
        />
      )}
      {marked && <span className="text-xs leading-none font-bold text-primary">{here ? 'Você está aqui' : 'Próximo'}</span>}
      <span
        className={cn(
          'line-clamp-2 max-w-full pr-3 text-sm font-semibold [overflow-wrap:anywhere]',
          color === 'grey' ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {withBreakpoints(concept.title)}
      </span>
      {(depth || lesson || exercises > 0) && (
        <span className="mt-auto flex w-full items-center justify-between gap-2 text-xs text-muted-foreground" aria-hidden>
          <span>{depth}</span>
          {/* What the agent prepared: the base, the exercises (with their count), a check once all is done. */}
          <span className="flex items-center gap-2">
            {lesson && <BookOpen size={14} className={KIND_TINTS.lesson.mark} />}
            {exercises > 0 && (
              <span className={cn('inline-flex items-center gap-0.5 font-bold tabular-nums', KIND_TINTS.exercise.ink)}>
                <CodeXml size={14} />
                {exercises}
              </span>
            )}
            {done && <Check size={14} className="text-success" strokeWidth={3} />}
          </span>
        </span>
      )}
    </button>
  );
}
