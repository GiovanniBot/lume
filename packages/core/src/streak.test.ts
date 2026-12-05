import { describe, expect, it } from 'vitest';
import { currentStreak, streakLength } from './streak';

describe('streakLength', () => {
  it('is 0 without study days', () => {
    expect(streakLength([], '2026-05-10')).toBe(0);
  });

  it('counts consecutive days ending today', () => {
    expect(streakLength(['2026-05-08', '2026-05-09', '2026-05-10'], '2026-05-10')).toBe(3);
  });

  it('is not broken when today has not been studied yet', () => {
    expect(streakLength(['2026-05-08', '2026-05-09'], '2026-05-10')).toBe(2);
  });

  it('is broken by a missed day', () => {
    expect(streakLength(['2026-05-07', '2026-05-08'], '2026-05-10')).toBe(0);
    expect(streakLength(['2026-05-06', '2026-05-08', '2026-05-09', '2026-05-10'], '2026-05-10')).toBe(3);
  });

  it('crosses month boundaries', () => {
    expect(streakLength(['2026-04-30', '2026-05-01'], '2026-05-01')).toBe(2);
  });
});

describe('currentStreak', () => {
  const days = [
    { day: '2026-05-08', reviews: 4 },
    { day: '2026-05-09', reviews: 10 },
  ];

  it('uses the learner timezone to decide what "today" is', () => {
    // 02:00 UTC on May 11 is still May 10 in São Paulo (UTC-3): yesterday was studied, streak alive.
    const now = new Date('2026-05-11T02:00:00Z');
    expect(currentStreak(days, now, 'America/Sao_Paulo')).toBe(2);
    // In UTC it is already May 11, so May 10 was missed.
    expect(currentStreak(days, now, 'UTC')).toBe(0);
  });

  it('ignores rows with zero reviews', () => {
    const now = new Date('2026-05-09T15:00:00Z');
    expect(currentStreak([...days, { day: '2026-05-07', reviews: 0 }], now, 'UTC')).toBe(2);
    expect(currentStreak([{ day: '2026-05-09', reviews: 0 }], now, 'UTC')).toBe(0);
  });
});
