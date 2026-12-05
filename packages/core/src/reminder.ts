import { localDay } from './dates';
import type { Day } from './types';

/**
 * What a device remembers to decide on its own (app open or service worker wake-up)
 * whether to show the daily reminder. Written by the app whenever data changes.
 */
export interface ReminderSnapshot {
  enabled: boolean;
  /** `HH:MM` in `timeZone`; `null` = no reminder. */
  reminderTime: string | null;
  timeZone: string;
  /** Earliest due day of a concept with questions; `null` when there are no questions. */
  nextReviewDay: Day | null;
  lastStudiedDay: Day | null;
  lastNotifiedDay: Day | null;
}

/** `HH:MM` (24 h) of `instant` in `timeZone`. */
export function localTime(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return `${part('hour')}:${part('minute')}`;
}

/** Remind once a day, after the chosen time, only if something is due and nothing was studied yet. */
export function shouldRemind(snapshot: ReminderSnapshot, now: Date): boolean {
  if (!snapshot.enabled || !snapshot.reminderTime || !snapshot.nextReviewDay) return false;
  const today = localDay(now, snapshot.timeZone);
  return (
    snapshot.nextReviewDay <= today &&
    snapshot.lastStudiedDay !== today &&
    snapshot.lastNotifiedDay !== today &&
    localTime(now, snapshot.timeZone) >= snapshot.reminderTime
  );
}
