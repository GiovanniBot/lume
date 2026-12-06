import { describe, expect, it } from 'vitest';
import {
  buildPath,
  currentStepIndex,
  pathProgress,
  stepAfter,
  stepBefore,
  stepHref,
  stepKey,
  summarizePath,
  type PathStep,
} from './path';
import type { Exercise, Lesson } from './types';

function lesson(id: string, conceptId: string, createdAt: string, overrides: Partial<Lesson> = {}): Lesson {
  return { id, userId: 'u', conceptId, title: `Lição ${id}`, body: 'Texto.', reason: 'path', createdAt, retiredAt: null, readAt: null, ...overrides };
}

function exercise(id: string, conceptId: string, createdAt: string, overrides: Partial<Exercise> = {}): Exercise {
  return {
    id,
    userId: 'u',
    conceptId,
    language: 'javascript',
    title: `Exercício ${id}`,
    prompt: 'Escreva.',
    starterCode: '',
    tests: [{ name: 't', code: 'expect(1).toBe(1);' }],
    hints: [],
    createdAt,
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

const keys = (steps: readonly PathStep[]) => steps.map(stepKey);

describe('buildPath', () => {
  it('puts each concept as its lesson then its exercises, concepts in the order they first got content', () => {
    const steps = buildPath({
      lessons: [lesson('l2', 'js-closures', '2026-12-02T10:00:00Z'), lesson('l1', 'js-functions', '2026-12-01T10:00:00Z')],
      exercises: [
        exercise('e3', 'js-closures', '2026-12-02T10:05:00Z'),
        exercise('e2', 'js-functions', '2026-12-01T10:10:00Z'),
        exercise('e1', 'js-functions', '2026-12-01T10:05:00Z'),
      ],
    });
    expect(keys(steps)).toEqual(['lesson:l1', 'exercise:e1', 'exercise:e2', 'lesson:l2', 'exercise:e3']);
    expect(steps.map((step) => step.conceptId)).toEqual(['js-functions', 'js-functions', 'js-functions', 'js-closures', 'js-closures']);
  });

  it('places a concept by its lesson when it has one, so a rewritten base moves it to where it was rewritten', () => {
    const steps = buildPath({
      lessons: [
        lesson('rewritten', 'js-loops', '2026-12-03T00:00:00Z', { reason: 'reinforcement' }),
        lesson('mid', 'js-scope', '2026-12-02T00:00:00Z', { readAt: '2026-12-02T01:00:00Z' }),
      ],
      exercises: [exercise('e-early', 'js-loops', '2026-12-01T00:00:00Z', { passedAt: '2026-12-01T01:00:00Z' })],
    });
    // The lesson still comes first inside its concept, and the new lesson is a pending step again.
    expect(keys(steps)).toEqual(['lesson:mid', 'lesson:rewritten', 'exercise:e-early']);
    expect(currentStepIndex(steps)).toBe(1);
  });

  it('places a concept without a lesson by its first exercise', () => {
    const steps = buildPath({
      lessons: [lesson('l', 'js-scope', '2026-12-02T00:00:00Z')],
      exercises: [exercise('e2', 'js-loops', '2026-12-03T00:00:00Z'), exercise('e1', 'js-loops', '2026-12-01T00:00:00Z')],
    });
    expect(keys(steps)).toEqual(['exercise:e1', 'exercise:e2', 'lesson:l']);
  });

  it('breaks ties by concept id and reads timestamps in either Postgres format', () => {
    const steps = buildPath({
      lessons: [lesson('b', 'js-b', '2026-12-01 10:00:00+00'), lesson('a', 'js-a', '2026-12-01T10:00:00.000Z')],
      exercises: [exercise('c', 'js-c', '2026-12-01 09:00:00.123456+00')],
    });
    expect(keys(steps)).toEqual(['exercise:c', 'lesson:a', 'lesson:b']);
  });

  it('leaves out retired items and concepts that no longer exist', () => {
    const steps = buildPath({
      lessons: [
        lesson('old', 'js-functions', '2026-12-01T00:00:00Z', { retiredAt: '2026-12-02T00:00:00Z' }),
        lesson('gone', 'meu.abcdef', '2026-12-01T00:00:00Z'),
      ],
      exercises: [
        exercise('retired', 'js-functions', '2026-12-01T00:00:00Z', { retiredAt: '2026-12-02T00:00:00Z' }),
        exercise('kept', 'js-functions', '2026-12-03T00:00:00Z'),
      ],
      concepts: [{ id: 'js-functions' }],
    });
    expect(keys(steps)).toEqual(['exercise:kept']);
  });

  it('marks a lesson done once read and an exercise once solved', () => {
    const steps = buildPath({
      lessons: [lesson('l', 'js-functions', '2026-12-01T00:00:00Z', { readAt: '2026-12-01T01:00:00Z' })],
      exercises: [
        exercise('solved', 'js-functions', '2026-12-01T00:01:00Z', { passedAt: '2026-12-01T02:00:00Z' }),
        exercise('open', 'js-functions', '2026-12-01T00:02:00Z', { attempts: 3 }),
      ],
    });
    expect(steps.map((step) => step.done)).toEqual([true, true, false]);
  });

  it('is empty without content', () => {
    expect(buildPath({ lessons: [], exercises: [] })).toEqual([]);
  });
});

describe('walking the path', () => {
  const steps = buildPath({
    lessons: [
      lesson('l1', 'js-functions', '2026-12-01T00:00:00Z', { readAt: '2026-12-01T01:00:00Z' }),
      lesson('l2', 'js-closures', '2026-12-02T00:00:00Z'),
    ],
    exercises: [
      exercise('e1', 'js-functions', '2026-12-01T00:01:00Z'),
      exercise('e2', 'js-closures', '2026-12-02T00:01:00Z', { passedAt: '2026-12-02T03:00:00Z' }),
    ],
  });

  it('has stable keys and the app address of each step', () => {
    expect(keys(steps)).toEqual(['lesson:l1', 'exercise:e1', 'lesson:l2', 'exercise:e2']);
    expect(steps.map(stepHref)).toEqual(['/licao/l1', '/exercicio/e1', '/licao/l2', '/exercicio/e2']);
  });

  it('finds the current step: the first not done', () => {
    expect(currentStepIndex(steps)).toBe(1);
    expect(currentStepIndex(steps.map((step) => ({ ...step, done: true })))).toBe(-1);
    expect(currentStepIndex([])).toBe(-1);
  });

  it('goes forward and back, stopping at the ends and on unknown keys', () => {
    expect(stepAfter(steps, 'lesson:l1')?.conceptId).toBe('js-functions');
    expect(stepKey(stepAfter(steps, 'exercise:e1')!)).toBe('lesson:l2');
    expect(stepAfter(steps, 'exercise:e2')).toBeNull();
    expect(stepKey(stepBefore(steps, 'lesson:l2')!)).toBe('exercise:e1');
    expect(stepBefore(steps, 'lesson:l1')).toBeNull();
    expect(stepAfter(steps, 'lesson:nada')).toBeNull();
    expect(stepBefore(steps, 'lesson:nada')).toBeNull();
  });

  it('counts the progress', () => {
    expect(pathProgress(steps)).toEqual({ done: 2, total: 4 });
    expect(pathProgress([])).toEqual({ done: 0, total: 0 });
  });
});

describe('summarizePath', () => {
  it('summarises each concept in path order (the lesson places it), ignoring retired items', () => {
    const summary = summarizePath(
      [
        lesson('l1', 'js-closures', '2026-12-02T00:00:00Z', { readAt: '2026-12-02T01:00:00Z' }),
        lesson('old', 'js-loops', '2026-11-01T00:00:00Z', { retiredAt: '2026-11-02T00:00:00Z' }),
      ],
      [
        exercise('e1', 'js-functions', '2026-12-01T00:00:00Z', { passedAt: '2026-12-01T01:00:00Z' }),
        exercise('e2', 'js-functions', '2026-12-01T00:05:00Z'),
        exercise('e3', 'js-closures', '2026-12-01T12:00:00Z'),
        exercise('e4', 'js-loops', '2026-12-03T00:00:00Z'),
        exercise('e5', 'js-loops', '2026-11-30T00:00:00Z'),
      ],
    );
    expect(summary).toEqual([
      { conceptId: 'js-loops', hasLesson: false, lessonRead: false, exercises: 2, exercisesSolved: 0, placedAt: '2026-11-30T00:00:00Z' },
      { conceptId: 'js-functions', hasLesson: false, lessonRead: false, exercises: 2, exercisesSolved: 1, placedAt: '2026-12-01T00:00:00Z' },
      { conceptId: 'js-closures', hasLesson: true, lessonRead: true, exercises: 1, exercisesSolved: 0, placedAt: '2026-12-02T00:00:00Z' },
    ]);
  });
});
