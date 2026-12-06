import { describe, expect, it } from 'vitest';
import { reviewedToday, summarizeReview, weekStrip } from './progress';
import type { Box } from './types';

const result = (conceptId: string, correct: boolean, isRepeat = false) => ({
  conceptId,
  questionId: `q-${conceptId}`,
  isRepeat,
  correct,
  chosenAnswer: '',
});

describe('summarizeReview', () => {
  it('counts first attempts and lists concepts that moved', () => {
    const before = new Map<string, Box>([['a', 2], ['b', 3]]);
    const after = new Map<string, Box>([['a', 3], ['b', 1], ['c', 1], ['d', 1]]);
    const summary = summarizeReview(
      [result('a', true), result('b', false), result('c', true), result('d', false), result('b', true, true)],
      before,
      after,
    );
    expect(summary).toEqual({
      correct: 2,
      total: 4,
      movedUp: [{ conceptId: 'a', from: 2, to: 3 }, { conceptId: 'c', from: 0, to: 1 }],
      movedDown: [{ conceptId: 'b', from: 3, to: 1 }],
    });
  });
});

describe('summarizeReview with extra questions', () => {
  it('counts their answers but lists each concept once', () => {
    const before = new Map<string, Box>([['a', 1]]);
    const after = new Map<string, Box>([['a', 2]]);
    const summary = summarizeReview([result('a', true), { ...result('a', true), questionId: 'q-a2', extra: true }], before, after);
    expect(summary).toEqual({ correct: 2, total: 2, movedUp: [{ conceptId: 'a', from: 1, to: 2 }], movedDown: [] });
  });
});

describe('reviewedToday', () => {
  it('counts concepts last reviewed on the local day', () => {
    const rows = [
      { lastReviewedAt: '2026-05-10T12:00:00Z' },
      { lastReviewedAt: '2026-05-11T01:00:00Z' }, // still May 10 in São Paulo
      { lastReviewedAt: '2026-05-09T12:00:00Z' },
      { lastReviewedAt: null },
    ];
    expect(reviewedToday(rows, '2026-05-10', 'America/Sao_Paulo')).toBe(2);
    expect(reviewedToday(rows, '2026-05-10', 'UTC')).toBe(1);
  });
});

describe('weekStrip', () => {
  it('lists the last 7 days, oldest first', () => {
    const strip = weekStrip(
      [
        { day: '2026-05-10', reviews: 3 },
        { day: '2026-05-08', reviews: 1 },
        { day: '2026-05-07', reviews: 0 },
        { day: '2026-05-01', reviews: 5 },
      ],
      '2026-05-10',
    );
    expect(strip.map((d) => d.day)).toEqual(['2026-05-04', '2026-05-05', '2026-05-06', '2026-05-07', '2026-05-08', '2026-05-09', '2026-05-10']);
    expect(strip.map((d) => d.studied)).toEqual([false, false, false, false, true, false, true]);
  });
});
