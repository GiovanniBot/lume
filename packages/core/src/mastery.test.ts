import { describe, expect, it } from 'vitest';
import { masteryColor } from './mastery';

describe('masteryColor', () => {
  it('is grey without questions, whatever the box', () => {
    expect(masteryColor(0, undefined)).toBe('grey');
    expect(masteryColor(0, 5)).toBe('grey');
  });

  it('is red for a concept with questions never reviewed (box 0)', () => {
    expect(masteryColor(3, undefined)).toBe('red');
  });

  it.each([
    [0, 'red'],
    [1, 'red'],
    [2, 'yellow'],
    [3, 'yellow'],
    [4, 'green'],
    [5, 'green'],
  ] as const)('box %i is %s', (box, color) => {
    expect(masteryColor(1, box)).toBe(color);
  });
});
