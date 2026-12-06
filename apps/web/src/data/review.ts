import { initialMastery, reviewOutcome, type Day, type Mastery, type Question } from '@lume/core';
import type { ReviewInput } from './DataStore';

/**
 * The mastery row after one review, shared by both stores so they schedule identically.
 * Returns `null` for the end-of-session repeat and for an extra question, which never move the box.
 */
export function nextMastery(
  current: Mastery | undefined,
  question: Pick<Question, 'id' | 'userId' | 'conceptId'>,
  review: ReviewInput,
  today: Day,
  now: Date,
): Mastery | null {
  if (review.isRepeat || review.extra) return null;
  const state = reviewOutcome(current ?? initialMastery(today), review.correct, today);
  return {
    userId: question.userId,
    conceptId: question.conceptId,
    ...state,
    lastQuestionId: question.id,
    lastReviewedAt: now.toISOString(),
  };
}

/** The device's timezone, used for new profiles. */
export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
}
