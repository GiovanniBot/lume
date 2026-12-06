import { describe, expect, it } from 'vitest';
import { exerciseStatus, sortExercises, summarizeExercises } from './exercise';
import { allPassed, parseRunnerMessage, type RunResult } from './exercise-protocol';
import type { Exercise } from './types';

function exercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: 'e1',
    userId: 'u',
    conceptId: 'js-functions',
    language: 'javascript',
    title: 'Soma',
    prompt: 'Escreva `soma`.',
    starterCode: 'function soma(a, b) {}',
    tests: [{ name: 'soma', code: 'expect(soma(1, 2)).toBe(3);' }],
    hints: [],
    createdAt: '2026-12-01T10:00:00Z',
    retiredAt: null,
    code: null,
    attempts: 0,
    passedAt: null,
    lastRunAt: null,
    lastPassed: null,
    lastTotal: null,
    ...overrides,
  };
}

describe('exerciseStatus', () => {
  it('is new, started or solved', () => {
    expect(exerciseStatus(exercise())).toBe('new');
    expect(exerciseStatus(exercise({ code: 'x' }))).toBe('started');
    expect(exerciseStatus(exercise({ attempts: 2 }))).toBe('started');
    expect(exerciseStatus(exercise({ attempts: 2, passedAt: '2026-12-02T10:00:00Z' }))).toBe('solved');
  });

  it('sorts started first, then new, then solved', () => {
    const sorted = sortExercises([
      exercise({ id: 'solved', passedAt: 'x', attempts: 1 }),
      exercise({ id: 'new' }),
      exercise({ id: 'started', attempts: 1 }),
    ]);
    expect(sorted.map((item) => item.id)).toEqual(['started', 'new', 'solved']);
  });
});

describe('summarizeExercises', () => {
  it('counts per concept and keeps the most recent run', () => {
    const summary = summarizeExercises([
      exercise({ id: 'a', passedAt: 'x', attempts: 1, lastRunAt: '2026-12-02T10:00:00Z', lastPassed: 3, lastTotal: 3 }),
      exercise({ id: 'b', attempts: 2, lastRunAt: '2026-12-03T10:00:00Z', lastPassed: 1, lastTotal: 4 }),
      exercise({ id: 'c' }),
      exercise({ id: 'd', retiredAt: 'x' }),
      exercise({ id: 'e', conceptId: 'js-loops' }),
    ]);
    expect(summary).toEqual([
      { conceptId: 'js-functions', total: 3, solved: 1, attempted: 1, notStarted: 1, lastPassed: 1, lastTotal: 4, lastRunAt: '2026-12-03T10:00:00Z' },
      { conceptId: 'js-loops', total: 1, solved: 0, attempted: 0, notStarted: 1, lastPassed: null, lastTotal: null, lastRunAt: null },
    ]);
  });
});

describe('parseRunnerMessage', () => {
  const result: RunResult = {
    status: 'done',
    error: null,
    tests: [{ name: 'soma', passed: true, message: null }],
    logs: [{ level: 'log', text: 'oi' }],
    logsTruncated: false,
    durationMs: 12,
  };

  it('accepts the two messages the sandbox sends', () => {
    expect(parseRunnerMessage({ source: 'lume-runner', type: 'ready' })).toEqual({ source: 'lume-runner', type: 'ready' });
    expect(parseRunnerMessage({ source: 'lume-runner', type: 'result', runId: 'r1', result, recycle: false })).toMatchObject({ runId: 'r1' });
  });

  it('refuses anything else', () => {
    expect(parseRunnerMessage(null)).toBeNull();
    expect(parseRunnerMessage('ready')).toBeNull();
    expect(parseRunnerMessage({ type: 'ready' })).toBeNull();
    expect(parseRunnerMessage({ source: 'lume-runner', type: 'result', runId: 'r1', result: { ...result, status: 'hacked' }, recycle: false })).toBeNull();
    expect(
      parseRunnerMessage({ source: 'lume-runner', type: 'result', runId: 'r1', result: { ...result, logs: Array(500).fill({ level: 'log', text: 'x' }) }, recycle: false }),
    ).toBeNull();
    expect(
      parseRunnerMessage({ source: 'lume-runner', type: 'result', runId: 'r1', result: { ...result, error: 'x'.repeat(5000) }, recycle: false }),
    ).toBeNull();
  });

  it('allPassed needs a finished run with every test green', () => {
    expect(allPassed(result)).toBe(true);
    expect(allPassed({ ...result, tests: [...result.tests, { name: 'b', passed: false, message: 'x' }] })).toBe(false);
    expect(allPassed({ ...result, status: 'timeout' })).toBe(false);
    expect(allPassed({ ...result, tests: [] })).toBe(false);
  });
});
