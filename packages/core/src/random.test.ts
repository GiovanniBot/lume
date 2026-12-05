import { describe, expect, it } from 'vitest';
import { pickOne, seededRng, shuffle } from './random';

describe('seededRng', () => {
  it('is deterministic and stays in [0, 1)', () => {
    const a = seededRng(42);
    const b = seededRng(42);
    for (let i = 0; i < 100; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('shuffle', () => {
  it('keeps every item and does not mutate the input', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const result = shuffle(input, seededRng(7));
    expect(result).not.toBe(input);
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...result].sort()).toEqual(input);
  });

  it('produces every permutation of a small list over many runs', () => {
    const rng = seededRng(1);
    const seen = new Set<string>();
    for (let i = 0; i < 500; i++) seen.add(shuffle(['a', 'b', 'c'], rng).join(''));
    expect(seen.size).toBe(6);
  });
});

describe('pickOne', () => {
  it('returns undefined for an empty list', () => {
    expect(pickOne([], seededRng(1))).toBeUndefined();
  });
});
