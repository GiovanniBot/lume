import { addDays, localDay } from './dates';
import type { ReviewResult } from './review-flow';
import type { Box, Day, Mastery, StudyDay } from './types';

export interface ConceptChange {
  conceptId: string;
  from: Box;
  to: Box;
}

export interface ReviewSummary {
  /** First attempts only; the end-of-session repeats are practice. */
  correct: number;
  total: number;
  movedUp: ConceptChange[];
  movedDown: ConceptChange[];
}

/**
 * What the end screen shows. `before` and `after` are each concept's box before the session
 * and now (missing = never reviewed = box 0). A wrong answer is never "up", even 0 → 1.
 */
export function summarizeReview(
  results: readonly ReviewResult[],
  before: ReadonlyMap<string, Box>,
  after: ReadonlyMap<string, Box>,
): ReviewSummary {
  const firstAttempts = results.filter((result) => !result.isRepeat);
  const movedUp: ConceptChange[] = [];
  const movedDown: ConceptChange[] = [];
  // A concept moves once per session: its extra questions (see `SessionItem.extra`) never move it.
  for (const result of firstAttempts.filter((result) => !result.extra)) {
    const change = { conceptId: result.conceptId, from: before.get(result.conceptId) ?? 0, to: after.get(result.conceptId) ?? 0 };
    if (result.correct && change.to > change.from) movedUp.push(change);
    else if (change.to < change.from) movedDown.push(change);
  }
  return { correct: firstAttempts.filter((result) => result.correct).length, total: firstAttempts.length, movedUp, movedDown };
}

/** Concepts already reviewed today (first attempts move `lastReviewedAt`), to know how much of the goal is done. */
export function reviewedToday(mastery: readonly Pick<Mastery, 'lastReviewedAt'>[], today: Day, timeZone: string): number {
  return mastery.filter((row) => row.lastReviewedAt !== null && localDay(new Date(row.lastReviewedAt), timeZone) === today).length;
}

export interface WeekDay {
  day: Day;
  studied: boolean;
}

/** The last 7 days, oldest first, ending today. */
export function weekStrip(studyDays: readonly Pick<StudyDay, 'day' | 'reviews'>[], today: Day): WeekDay[] {
  const studied = new Set(studyDays.filter((row) => row.reviews > 0).map((row) => row.day));
  return Array.from({ length: 7 }, (_, index) => {
    const day = addDays(today, index - 6);
    return { day, studied: studied.has(day) };
  });
}
