import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, isDay, isValidTimeZone, localDay } from './dates';

describe('localDay', () => {
  const instant = new Date('2026-03-10T02:30:00Z');

  it('uses the given timezone, not UTC', () => {
    expect(localDay(instant, 'UTC')).toBe('2026-03-10');
    expect(localDay(instant, 'America/Sao_Paulo')).toBe('2026-03-09');
    expect(localDay(instant, 'Asia/Tokyo')).toBe('2026-03-10');
  });
});

describe('addDays / daysBetween', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('is not affected by daylight saving changes', () => {
    // 2026-03-08 is a DST change in the US; days are plain dates, so it does not matter.
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
  });

  it('counts negative distances', () => {
    expect(daysBetween('2026-01-10', '2026-01-03')).toBe(-7);
  });
});

describe('validators', () => {
  it('recognises days', () => {
    expect(isDay('2026-01-31')).toBe(true);
    expect(isDay('2026-1-31')).toBe(false);
    expect(isDay('2026-13-01')).toBe(false);
  });

  it('recognises IANA timezones', () => {
    expect(isValidTimeZone('America/Sao_Paulo')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });
});
