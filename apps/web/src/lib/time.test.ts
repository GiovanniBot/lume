import { describe, expect, it } from 'vitest';
import { HOURS, formatTime, minuteOptions, parseTime } from './time';

describe('HOURS', () => {
  it('lists 00 to 23', () => {
    expect(HOURS).toHaveLength(24);
    expect(HOURS[0]).toBe('00');
    expect(HOURS[23]).toBe('23');
  });
});

describe('minuteOptions', () => {
  it('lists every 5 minutes', () => {
    const minutes = minuteOptions();
    expect(minutes).toHaveLength(12);
    expect(minutes.slice(0, 3)).toEqual(['00', '05', '10']);
    expect(minutes.at(-1)).toBe('55');
  });

  it('does not repeat a minute on the grid', () => {
    expect(minuteOptions('30')).toEqual(minuteOptions());
  });

  it('adds an off-grid minute in its place', () => {
    const minutes = minuteOptions('42');
    expect(minutes).toHaveLength(13);
    expect(minutes.slice(8, 11)).toEqual(['40', '42', '45']);
  });

  it('ignores a malformed minute', () => {
    expect(minuteOptions('7')).toEqual(minuteOptions());
    expect(minuteOptions('61')).toEqual(minuteOptions());
  });
});

describe('parseTime and formatTime', () => {
  it('splits and joins HH:MM', () => {
    expect(parseTime('07:42')).toEqual({ hour: '07', minute: '42' });
    expect(formatTime('07', '42')).toBe('07:42');
  });

  it('treats empty and malformed values as no time', () => {
    expect(parseTime('')).toBeNull();
    expect(parseTime(null)).toBeNull();
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('7:00')).toBeNull();
  });
});
