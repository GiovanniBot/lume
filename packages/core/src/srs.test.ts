import { describe, expect, it } from 'vitest';
import { LEITNER_INTERVALS, initialMastery, isDue, reviewOutcome } from './srs';
import type { Box } from './types';

const today = '2026-05-10';

describe('reviewOutcome', () => {
  it('moves a new concept from box 0 to 1, due tomorrow', () => {
    expect(reviewOutcome(initialMastery(today), true, today)).toEqual({
      box: 1,
      dueOn: '2026-05-11',
      correctCount: 1,
      wrongCount: 0,
    });
  });

  it.each([
    [1, 2, '2026-05-13'],
    [2, 3, '2026-05-17'],
    [3, 4, '2026-05-25'],
    [4, 5, '2026-06-09'],
  ] as const)('correct in box %i goes to box %i, due %s', (from, to, dueOn) => {
    const result = reviewOutcome({ box: from as Box, dueOn: today, correctCount: 3, wrongCount: 1 }, true, today);
    expect(result).toEqual({ box: to, dueOn, correctCount: 4, wrongCount: 1 });
  });

  it('keeps box 5 at 5 and schedules 30 days ahead', () => {
    const result = reviewOutcome({ box: 5, dueOn: today, correctCount: 9, wrongCount: 0 }, true, today);
    expect(result.box).toBe(5);
    expect(result.dueOn).toBe('2026-06-09');
  });

  it.each([0, 1, 3, 5] as const)('wrong in box %i resets to box 1, due tomorrow', (box) => {
    const result = reviewOutcome({ box, dueOn: today, correctCount: 2, wrongCount: 2 }, false, today);
    expect(result).toEqual({ box: 1, dueOn: '2026-05-11', correctCount: 2, wrongCount: 3 });
  });

  it('uses the documented intervals', () => {
    expect(LEITNER_INTERVALS).toEqual([0, 1, 3, 7, 15, 30]);
  });
});

describe('isDue', () => {
  it('is due today or when overdue, not in the future', () => {
    expect(isDue({ dueOn: '2026-05-09' }, today)).toBe(true);
    expect(isDue({ dueOn: today }, today)).toBe(true);
    expect(isDue({ dueOn: '2026-05-11' }, today)).toBe(false);
  });
});
