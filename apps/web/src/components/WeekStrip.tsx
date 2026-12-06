import type { WeekDay } from '@lume/core';
import { cn } from '@/lib/utils';

const WEEKDAY = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WEEKDAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** The last 7 days: a lit ember (the mascot's colours) for each day with at least one review. */
export function WeekStrip({ days }: { days: WeekDay[] }) {
  return (
    <ol className="grid grid-cols-7" aria-label="Últimos 7 dias">
      {days.map(({ day, studied }, index) => {
        const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
        const isToday = index === days.length - 1;
        return (
          <li key={day} className="flex flex-col items-center gap-1">
            <span
              className={cn(
                'size-7 rounded-full border-2 border-mastery-grey',
                studied && 'border-lume-coral bg-[radial-gradient(circle_at_50%_40%,var(--lume-mel),var(--lume-laranja)_55%,var(--lume-coral))] shadow-glow-dot',
                isToday && !studied && 'border-dashed border-muted-foreground',
              )}
              aria-hidden
            />
            <span className={cn('text-xs font-bold text-muted-foreground', isToday && 'text-foreground')} aria-hidden>
              {WEEKDAY[weekday]}
            </span>
            <span className="sr-only">
              {isToday ? 'hoje' : WEEKDAY_NAMES[weekday]}: {studied ? 'estudou' : 'não estudou'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
