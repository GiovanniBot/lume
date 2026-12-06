import { describe, expect, it } from 'vitest';
import { optionState } from './optionState';

describe('optionState', () => {
  it('shows only the selection before the answer is confirmed', () => {
    expect([0, 1, 2].map((i) => optionState(i, null, null, 2))).toEqual(['idle', 'idle', 'idle']);
    expect([0, 1, 2].map((i) => optionState(i, 1, null, 2))).toEqual(['idle', 'selected', 'idle']);
  });

  it('reveals right and wrong after confirming', () => {
    expect([0, 1, 2].map((i) => optionState(i, 1, 1, 2))).toEqual(['dimmed', 'chosenWrong', 'revealed']);
    expect([0, 1, 2].map((i) => optionState(i, 2, 2, 2))).toEqual(['dimmed', 'dimmed', 'chosenRight']);
  });
});
