import type { WeekDay } from '@lume/core';
import styles from './WeekStrip.module.css';

const WEEKDAY = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const WEEKDAY_NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/** The last 7 days: a lit dot for each day with at least one review. */
export function WeekStrip({ days }: { days: WeekDay[] }) {
  return (
    <ol className={styles.strip} aria-label="Últimos 7 dias">
      {days.map(({ day, studied }, index) => {
        const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
        const isToday = index === days.length - 1;
        return (
          <li key={day} className={styles.day} data-today={isToday || undefined}>
            <span className={styles.dot} data-studied={studied || undefined} aria-hidden />
            <span className={styles.label} aria-hidden>
              {WEEKDAY[weekday]}
            </span>
            <span className="visually-hidden">
              {isToday ? 'hoje' : WEEKDAY_NAMES[weekday]}: {studied ? 'estudou' : 'não estudou'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
