import { DONT_KNOW } from '@lume/core';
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

  it('marks no option as chosen after "Não sei", and reveals the right one', () => {
    expect([0, 1, 2].map((i) => optionState(i, null, DONT_KNOW, 2))).toEqual(['dimmed', 'dimmed', 'revealed']);
  });
});
