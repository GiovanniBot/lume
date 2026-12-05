import { addDays } from './dates';
import type { Box, Day, Mastery } from './types';

/** Days until the next review for each Leitner box. */
export const LEITNER_INTERVALS = [0, 1, 3, 7, 15, 30] as const;
export const MAX_BOX: Box = 5;

/** The scheduling part of a mastery row. */
export type MasteryState = Pick<Mastery, 'box' | 'dueOn' | 'correctCount' | 'wrongCount'>;

/** A concept with active questions and no mastery row yet counts as box 0, due today. */
export function initialMastery(today: Day): MasteryState {
  return { box: 0, dueOn: today, correctCount: 0, wrongCount: 0 };
}

/**
 * Applies one answer to a concept's mastery.
 * Correct moves one box up (max 5); wrong sends it back to box 1, due tomorrow.
 */
export function reviewOutcome(current: MasteryState, correct: boolean, today: Day): MasteryState {
  if (!correct) {
    return { box: 1, dueOn: addDays(today, 1), correctCount: current.correctCount, wrongCount: current.wrongCount + 1 };
  }
  const box = Math.min(current.box + 1, MAX_BOX) as Box;
  return {
    box,
    dueOn: addDays(today, LEITNER_INTERVALS[box]),
    correctCount: current.correctCount + 1,
    wrongCount: current.wrongCount,
  };
}

export function isDue(state: Pick<MasteryState, 'dueOn'>, today: Day): boolean {
  return state.dueOn <= today;
}
