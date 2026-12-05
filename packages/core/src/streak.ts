import { addDays, localDay } from './dates';
import type { Day } from './types';

/**
 * Consecutive days with at least one review, ending today or yesterday.
 * Today not yet studied does not break the streak.
 */
export function streakLength(studiedDays: Iterable<Day>, today: Day): number {
  const days = new Set(studiedDays);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Streak as of `now`, with "today" taken from the learner's timezone. */
export function currentStreak(
  studyDays: Iterable<{ day: Day; reviews: number }>,
  now: Date,
  timeZone: string,
): number {
  const studied = [...studyDays].filter((row) => row.reviews > 0).map((row) => row.day);
  return streakLength(studied, localDay(now, timeZone));
}
