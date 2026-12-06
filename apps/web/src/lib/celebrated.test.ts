// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { markCelebrated, wasCelebrated } from './celebrated';

beforeEach(() => sessionStorage.clear());

describe('celebrated sessions', () => {
  it('remembers a celebration for the tab', () => {
    expect(wasCelebrated('s1')).toBe(false);
    markCelebrated('s1');
    markCelebrated('s1');
    expect(wasCelebrated('s1')).toBe(true);
    expect(wasCelebrated('s2')).toBe(false);
  });

  it('survives a broken value', () => {
    sessionStorage.setItem('lume:celebrated', '{');
    expect(wasCelebrated('s1')).toBe(false);
    markCelebrated('s1');
    expect(wasCelebrated('s1')).toBe(true);
  });
});
