import type { JournalEntry } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { groupByDay, journalDayLabel } from './journalDays';

const now = new Date(2026, 11, 14, 15, 0);
const at = (date: Date, id = date.toISOString()): JournalEntry => ({ id, userId: 'local', conceptId: null, kind: 'insight', text: id, learnerWords: false, createdAt: date.toISOString() });

describe('journalDayLabel', () => {
  it('says Hoje, Ontem, or the day and month (with the year when it is another one)', () => {
    expect(journalDayLabel(new Date(2026, 11, 14, 0, 5).toISOString(), now)).toBe('Hoje');
    expect(journalDayLabel(new Date(2026, 11, 13, 23, 59).toISOString(), now)).toBe('Ontem');
    expect(journalDayLabel(new Date(2026, 11, 12, 9, 0).toISOString(), now)).toBe('12 de dezembro');
    expect(journalDayLabel(new Date(2025, 11, 12, 9, 0).toISOString(), now)).toBe('12 de dezembro de 2025');
  });
});

describe('groupByDay', () => {
  it('keeps the listed order and starts a group at each new day', () => {
    const days = groupByDay([at(new Date(2026, 11, 14, 10), 'a'), at(new Date(2026, 11, 14, 8), 'b'), at(new Date(2026, 11, 12, 20), 'c')], now);
    expect(days.map((day) => [day.label, day.entries.map((entry) => entry.id)])).toEqual([
      ['Hoje', ['a', 'b']],
      ['12 de dezembro', ['c']],
    ]);
  });
});
