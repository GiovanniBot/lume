import type { RunResult } from '@lume/core';
import { describe, expect, it } from 'vitest';
import {
  revealAdvance,
  revealCurrent,
  revealDone,
  revealPassed,
  revealSkip,
  revealStart,
  revealStepMs,
  revealTimeline,
  revealTone,
} from './reveal';

function run(passes: boolean[], status: RunResult['status'] = 'done'): RunResult {
  return {
    status,
    error: status === 'done' ? null : 'Erro de sintaxe na linha 1.',
    tests: passes.map((passed, index) => ({ name: `teste ${index + 1}`, passed, message: passed ? null : 'Esperado 1.' })),
    logs: [],
    logsTruncated: false,
    durationMs: 3,
  };
}

describe('reveal timing', () => {
  it('spreads about 1.4 s over the tests, clamped to 180–380 ms each', () => {
    expect(revealStepMs(4)).toBe(350);
    expect(revealStepMs(2)).toBe(380);
    expect(revealStepMs(1)).toBe(380);
    expect(revealStepMs(7)).toBe(200);
    expect(revealStepMs(20)).toBe(180);
    expect(revealStepMs(0)).toBe(0);
  });

  it('resolves the tests in order, one beat apart', () => {
    expect(revealTimeline(4)).toEqual([350, 700, 1050, 1400]);
    expect(revealTimeline(0)).toEqual([]);
  });
});

describe('reveal state', () => {
  it('starts with nothing shown and walks the tests in order', () => {
    let state = revealStart(run([true, false, true]), false);
    expect(state).toEqual({ total: 3, shown: 0 });
    expect(revealCurrent(state)).toBe(0);
    state = revealAdvance(state);
    expect(revealCurrent(state)).toBe(1);
    state = revealAdvance(revealAdvance(state));
    expect(revealDone(state)).toBe(true);
    expect(revealCurrent(state)).toBeNull();
    expect(revealAdvance(state).shown).toBe(3);
  });

  it('skips to the end', () => {
    const state = revealSkip(revealAdvance(revealStart(run([true, true, false, true]), false)));
    expect(state).toEqual({ total: 4, shown: 4 });
    expect(revealDone(state)).toBe(true);
    expect(revealCurrent(state)).toBeNull();
  });

  it('shows everything at once under reduced motion or when the code never reached the tests', () => {
    expect(revealDone(revealStart(run([true, false]), true))).toBe(true);
    expect(revealDone(revealStart(run([false, false], 'syntax-error'), false))).toBe(true);
  });

  it('colours the bar by what has resolved so far', () => {
    const result = run([true, false, true]);
    expect(revealTone(null, 0)).toBe('none');
    expect(revealTone(result, 0)).toBe('none');
    expect(revealTone(result, 1)).toBe('green');
    expect(revealTone(result, 2)).toBe('amber');
    expect(revealTone(run([false, false]), 2)).toBe('red');
    expect(revealPassed(result, 2)).toBe(1);
    expect(revealPassed(result, 3)).toBe(2);
  });
});
