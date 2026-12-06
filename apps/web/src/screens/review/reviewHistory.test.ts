import { describe, expect, it } from 'vitest';
import { canPeekBack, peekBack, peekForward } from './reviewHistory';

describe('review history', () => {
  it('can go back only when there is an earlier answered question', () => {
    expect(canPeekBack(null, 0)).toBe(false);
    expect(canPeekBack(null, 2)).toBe(true);
    expect(canPeekBack(1, 2)).toBe(true);
    expect(canPeekBack(0, 2)).toBe(false);
  });

  it('goes back from the live question to the last answered one, then further back', () => {
    expect(peekBack(null, 3)).toBe(2);
    expect(peekBack(2, 3)).toBe(1);
    expect(peekBack(1, 3)).toBe(0);
  });

  it('stays put when there is nothing earlier', () => {
    expect(peekBack(null, 0)).toBeNull();
    expect(peekBack(0, 3)).toBe(0);
  });

  it('goes forward, then back to the live question after the last answered one', () => {
    expect(peekForward(0, 3)).toBe(1);
    expect(peekForward(1, 3)).toBe(2);
    expect(peekForward(2, 3)).toBeNull();
    expect(peekForward(null, 3)).toBeNull();
  });
});
