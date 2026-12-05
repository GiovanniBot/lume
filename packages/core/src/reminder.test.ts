import { describe, expect, it } from 'vitest';
import { localTime, shouldRemind, type ReminderSnapshot } from './reminder';

const snapshot: ReminderSnapshot = {
  enabled: true,
  reminderTime: '19:00',
  timeZone: 'America/Sao_Paulo',
  nextReviewDay: '2026-05-10',
  lastStudiedDay: '2026-05-09',
  lastNotifiedDay: null,
};
// 22:30 UTC = 19:30 in São Paulo on May 10.
const evening = new Date('2026-05-10T22:30:00Z');

describe('localTime', () => {
  it('formats the wall-clock time of the timezone', () => {
    expect(localTime(evening, 'America/Sao_Paulo')).toBe('19:30');
    expect(localTime(new Date('2026-05-10T03:05:00Z'), 'UTC')).toBe('03:05');
  });
});

describe('shouldRemind', () => {
  it('reminds after the chosen time when something is due and nothing was studied', () => {
    expect(shouldRemind(snapshot, evening)).toBe(true);
  });

  it('stays quiet before the time', () => {
    expect(shouldRemind(snapshot, new Date('2026-05-10T21:30:00Z'))).toBe(false);
  });

  it.each([
    ['disabled', { enabled: false }],
    ['no reminder time', { reminderTime: null }],
    ['no questions', { nextReviewDay: null }],
    ['nothing due today', { nextReviewDay: '2026-05-11' }],
    ['already studied today', { lastStudiedDay: '2026-05-10' }],
    ['already reminded today', { lastNotifiedDay: '2026-05-10' }],
  ] as const)('stays quiet when %s', (_, change) => {
    expect(shouldRemind({ ...snapshot, ...change }, evening)).toBe(false);
  });
});
