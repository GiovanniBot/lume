import { initialMastery, reviewOutcome, type Day, type Mastery, type Question } from '@lume/core';
import type { ReviewInput } from './DataStore';

/**
 * The mastery row after one review, shared by both stores so they schedule identically.
 * An extra question never moves the box: it only becomes the concept's last question (so the next session asks
 * another one), and returns `null` when the concept has no row yet.
 */
export function nextMastery(
  current: Mastery | undefined,
  question: Pick<Question, 'id' | 'userId' | 'conceptId'>,
  review: ReviewInput,
  today: Day,
  now: Date,
): Mastery | null {
  if (review.extra) return current ? { ...current, lastQuestionId: question.id } : null;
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
