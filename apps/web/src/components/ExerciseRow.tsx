import { exerciseStatus, type Exercise, type Track } from '@lume/core';
import { ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { KindIcon } from './KindIcon';
import { ModuleIcon } from './ModuleIcon';
import { EXERCISE_STATUS_LABELS, exerciseProgressText } from '../screens/exercise/exerciseText';

/**
 * One coding exercise as a row that opens it: title, a quiet line (tests, last run, or the concept) and its
 * state as a pill (novo, em andamento, resolvido).
 */
export function ExerciseRow({
  exercise,
  detail,
  track,
  fresh = false,
  state,
  className,
}: {
  exercise: Exercise;
  detail?: string;
  /** The exercise's module, when the row lists several: its logo leads the quiet line. */
  track?: Track;
  /** Just sent by the agent (Hoje's news card): an accent "Novo" chip instead of the state. */
  fresh?: boolean;
  /** Router state for the exercise screen, e.g. where its "back" goes. */
  state?: unknown;
  className?: string;
}) {
  const status = exerciseStatus(exercise);
  return (
    // The link stays still on hover and its surface lifts a little, so the pointer never slips off its edge.
    <Link to={`/exercicio/${exercise.id}`} state={state} className={cn('group block rounded-lg text-foreground no-underline', className)}>
      <span className="flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 transition-[translate,border-color,box-shadow] duration-200 ease-lume group-hover:-translate-y-0.5 group-hover:border-muted-foreground group-hover:shadow-float">
        <KindIcon kind="exercise" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="line-clamp-2 font-semibold leading-snug">{exercise.title}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
            {track && <ModuleIcon track={track} size={13} variant="bare" />}
            <span className="truncate">{detail ?? exerciseProgressText(exercise)}</span>
          </span>
        </span>
        {/* A new state crossfades in place of the old one. */}
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={status}
            className="flex-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {fresh ? (
              <Badge>Novo</Badge>
            ) : (
              <Badge variant={status === 'new' ? 'outline' : 'default'} className={cn(status === 'solved' && 'bg-mastery-green/12 text-mastery-green')}>
                {EXERCISE_STATUS_LABELS[status]}
              </Badge>
            )}
          </motion.span>
        </AnimatePresence>
        <ChevronRight size={18} className="flex-none text-muted-foreground" aria-hidden />
      </span>
    </Link>
  );
}
