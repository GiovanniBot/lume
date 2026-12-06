import type { Concept, MasteryColor } from '@lume/core';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { MasteryDot } from '../../components/MasteryDot';
import { DEPTH_LABELS, MASTERY_LABELS } from '../../lib/format';

const TILE: Record<MasteryColor, string> = {
  grey: 'border-border bg-card text-muted-foreground hover:border-muted-foreground',
  red: 'border-mastery-red/35 bg-mastery-red/10 hover:border-mastery-red/70',
  yellow: 'border-mastery-yellow/35 bg-mastery-yellow/10 hover:border-mastery-yellow/70',
  green: 'border-mastery-green/35 bg-mastery-green/10 hover:border-mastery-green/70',
};

interface ConceptTileProps {
  concept: Concept;
  color: MasteryColor;
  /** The recommended next concept of the track. */
  next?: boolean;
  /** The agent sent new questions or exercises for it, not seen yet. */
  fresh?: boolean;
  onSelect: (conceptId: string) => void;
}

/** Lets long code names such as `Promise.withResolvers` wrap after a dot instead of overflowing. */
function withBreakpoints(title: string) {
  return title.split('.').flatMap((part, index) => (index === 0 ? [part] : [<wbr key={index} />, `.${part}`]));
}

/** A concept on a track map: a small tile tinted by mastery. */
export function ConceptTile({ concept, color, next = false, fresh = false, onSelect }: ConceptTileProps) {
  const depth = concept.depth ? DEPTH_LABELS[concept.depth] : null;
  const label = [`${concept.title}: ${MASTERY_LABELS[color]}`, depth, next && 'próximo passo', fresh && 'novo do seu agente']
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
        next && 'border-primary shadow-glow-soft hover:border-primary',
      )}
    >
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
      {next && <span className="text-xs leading-none font-bold text-primary">Próximo</span>}
      <span
        className={cn(
          'line-clamp-2 max-w-full pr-3 text-sm font-semibold [overflow-wrap:anywhere]',
          color === 'grey' ? 'text-muted-foreground' : 'text-foreground',
        )}
      >
        {withBreakpoints(concept.title)}
      </span>
      {depth && <span className="mt-auto text-xs text-muted-foreground">{depth}</span>}
    </button>
  );
}
