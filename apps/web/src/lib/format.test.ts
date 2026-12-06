import { describe, expect, it } from 'vitest';
import { streakText } from './format';

describe('streakText', () => {
  it('invites a first review only when there is something to review', () => {
    expect(streakText(0, true)).toBe('Revise hoje para acender sua sequência.');
    expect(streakText(0, false)).toBe('Sua sequência começa na primeira revisão.');
  });

  it('counts the days of the streak', () => {
    expect(streakText(1, true)).toBe('1 dia de estudo.');
    expect(streakText(4, true)).toBe('4 dias seguidos estudando.');
  });
});
