import { exerciseStatus, type Exercise } from '@lume/core';
import { ChevronRight, CodeXml } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { EXERCISE_STATUS_LABELS, exerciseProgressText } from '../screens/exercise/exerciseText';

/**
 * One coding exercise as a row that opens it: title, a quiet line (tests, last run, or the concept) and its
 * state as a pill (novo, em andamento, resolvido).
 */
export function ExerciseRow({ exercise, detail, className }: { exercise: Exercise; detail?: string; className?: string }) {
  const status = exerciseStatus(exercise);
  return (
    <Link
      to={`/exercicio/${exercise.id}`}
      className={cn(
        'flex min-h-14 items-center gap-3 rounded-lg border border-border bg-card px-3 py-2 text-foreground no-underline transition-colors duration-200 ease-lume hover:border-muted-foreground',
        className,
      )}
    >
      <span className="grid size-8 flex-none place-items-center rounded-lg bg-accent text-primary" aria-hidden>
        <CodeXml size={16} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">{exercise.title}</span>
        <span className="truncate text-sm text-muted-foreground">{detail ?? exerciseProgressText(exercise)}</span>
      </span>
      <Badge
        variant={status === 'new' ? 'outline' : 'default'}
        className={cn('flex-none', status === 'solved' && 'bg-mastery-green/12 text-mastery-green')}
      >
        {EXERCISE_STATUS_LABELS[status]}
      </Badge>
      <ChevronRight size={18} className="flex-none text-muted-foreground" aria-hidden />
    </Link>
  );
}
