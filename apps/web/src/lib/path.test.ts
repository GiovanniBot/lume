import { buildPath, type Concept, type Exercise, type Lesson, type Mastery, type Question } from '@lume/core';
import { describe, expect, it } from 'vitest';
import {
  activeLessonOf,
  exerciseRequest,
  groupContents,
  groupPath,
  openedFromReview,
  openedInPath,
  pathCardTarget,
  pathMoreRequest,
  prepareBatchRequest,
  prepareStepRequest,
  stepPosition,
  stepTitle,
  upcomingConcepts,
} from './path';

function lesson(id: string, conceptId: string, createdAt: string, overrides: Partial<Lesson> = {}): Lesson {
  return { id, userId: 'u', conceptId, title: `Base ${id}`, body: 'Texto.', reason: 'path', createdAt, retiredAt: null, readAt: null, ...overrides };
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

const READ = '2026-12-03T10:00:00Z';

describe('pathCardTarget', () => {
  it('is empty without steps', () => {
    expect(pathCardTarget([])).toEqual({ kind: 'empty' });
  });

  it('points to the first step not done', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z', { readAt: READ })],
      exercises: [exercise('e1', 'a', '2026-12-01T10:01:00Z')],
    });
    const target = pathCardTarget(steps);
    expect(target.kind).toBe('next');
    expect(target.kind === 'next' && stepTitle(target.step)).toBe('Exercício e1');
  });

  it('puts an unread reinforcement lesson first, even when an earlier step is open', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z'), lesson('l2', 'b', '2026-12-02T10:00:00Z', { reason: 'reinforcement' })],
      exercises: [exercise('e1', 'a', '2026-12-01T10:01:00Z')],
    });
    const target = pathCardTarget(steps);
    expect(target.kind).toBe('reinforcement');
    expect(target.kind === 'reinforcement' && target.step.lesson.id).toBe('l2');
  });

  it('forgets a reinforcement lesson once it is read', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z'), lesson('l2', 'b', '2026-12-02T10:00:00Z', { reason: 'reinforcement', readAt: READ })],
      exercises: [],
    });
    expect(pathCardTarget(steps)).toMatchObject({ kind: 'next', step: { kind: 'lesson', lesson: { id: 'l1' } } });
  });

  it('is done when every step is done', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z', { readAt: READ })],
      exercises: [exercise('e1', 'a', '2026-12-01T10:01:00Z', { passedAt: READ })],
    });
    expect(pathCardTarget(steps)).toEqual({ kind: 'done' });
  });
});

describe('groupPath', () => {
  it('groups the steps by concept, in path order, with their place and link', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'a', '2026-12-01T10:00:00Z', { readAt: READ }), lesson('l2', 'b', '2026-12-02T10:00:00Z')],
      exercises: [exercise('e1', 'a', '2026-12-01T10:01:00Z', { passedAt: READ }), exercise('e2', 'b', '2026-12-02T10:01:00Z')],
    });
    const groups = groupPath(steps);
    expect(groups.map((group) => [group.conceptId, group.done, group.steps.map((item) => [item.index, item.key, item.href])])).toEqual([
      ['a', true, [[0, 'lesson:l1', '/licao/l1'], [1, 'exercise:e1', '/exercicio/e1']]],
      ['b', false, [[2, 'lesson:l2', '/licao/l2'], [3, 'exercise:e2', '/exercicio/e2']]],
    ]);
  });
});

describe('activeLessonOf', () => {
  it('finds the concept lesson that is not retired', () => {
    const lessons = [
      lesson('old', 'a', '2026-12-01T10:00:00Z', { retiredAt: '2026-12-02T10:00:00Z' }),
      lesson('new', 'a', '2026-12-02T10:00:00Z'),
      lesson('other', 'b', '2026-12-03T10:00:00Z'),
    ];
    expect(activeLessonOf(lessons, 'a')?.id).toBe('new');
    expect(activeLessonOf(lessons, 'c')).toBeUndefined();
  });
});

describe('router state', () => {
  it('tells path mode and the review apart', () => {
    expect(openedInPath({ path: true })).toBe(true);
    expect(openedInPath({ from: '/codigo' })).toBe(false);
    expect(openedInPath(null)).toBe(false);
    expect(openedFromReview({ from: '/revisao' })).toBe(true);
    expect(openedFromReview({ path: true })).toBe(false);
  });
});

describe('copy', () => {
  it('says where a step sits and names the next concept in the request', () => {
    expect(stepPosition(2, 8)).toBe('passo 3 de 8');
    expect(pathMoreRequest({ title: 'Closures' })).toContain('começando por Closures');
    expect(pathMoreRequest(undefined)).toContain('próximos conceitos das minhas trilhas');
  });
});

describe('groupContents', () => {
  it('says what a concept on the path has, and what is missing', () => {
    const steps = buildPath({
      lessons: [lesson('l1', 'js-functions', '2026-12-01'), lesson('l2', 'js-loops', '2026-12-03')],
      exercises: [exercise('e1', 'js-functions', '2026-12-02'), exercise('e2', 'js-functions', '2026-12-02'), exercise('e3', 'js-scope', '2026-12-04')],
    });
    expect(groupPath(steps).map(groupContents)).toEqual([
      { label: 'Base · 2 exercícios', missing: null },
      { label: 'Base', missing: 'exercise' },
      { label: '1 exercício', missing: 'lesson' },
    ]);
  });
});

describe('upcomingConcepts', () => {
  const concept = (id: string, position: number, prerequisites: string[] = [], track: Concept['track'] = 'js'): Concept => ({
    id,
    ownerId: null,
    track,
    chapter: 'c1',
    title: id.toUpperCase(),
    summary: '',
    depth: 'foundation',
    position,
    prerequisites,
  });
  const question = (conceptId: string): Question => ({
    id: `q-${conceptId}`,
    userId: 'u',
    conceptId,
    prompt: 'P?',
    code: null,
    correctAnswer: 'c',
    wrongAnswers: ['a', 'b', 'd', 'e'],
    explanation: 'x',
    source: 'agent',
    createdAt: '2026-12-01',
    retiredAt: null,
  });
  const mastered = (conceptId: string): Mastery => ({
    userId: 'u',
    conceptId,
    box: 5,
    dueOn: '2027-01-01',
    correctCount: 9,
    wrongCount: 0,
    lastQuestionId: null,
    lastReviewedAt: null,
  });
  const concepts = [
    concept('a', 1),
    concept('b', 2, ['a']),
    concept('c', 3, ['b']),
    concept('d', 4),
    concept('x', 1, [], 'css'),
    concept('y', 2, ['x'], 'css'),
    concept('r', 1, [], 'react'),
  ];

  it('walks the chosen tracks in map order, prerequisites first, skipping the path and mastered concepts', () => {
    const data = { profile: { studyTracks: ['js', 'css'] as Concept['track'][] }, concepts, questions: [question('d')], mastery: [mastered('d')] };
    // a is on the path, so b is ready; d is mastered; css comes before js on the map.
    expect(upcomingConcepts(data, new Set(['a'])).map((item) => item.id)).toEqual(['x', 'y', 'b', 'c']);
    expect(upcomingConcepts(data, new Set(['a']), 2).map((item) => item.id)).toEqual(['x', 'y']);
  });

  it('is empty without chosen tracks', () => {
    expect(upcomingConcepts({ profile: { studyTracks: null }, concepts, questions: [], mastery: [] }, new Set())).toEqual([]);
  });

  it('writes the requests for the agent', () => {
    expect(prepareStepRequest('Closures')).toBe('Prepare no Lume a base e um exercício sobre "Closures" (o próximo do meu caminho).');
    expect(exerciseRequest('Closures')).toBe('Crie um exercício de código no Lume sobre "Closures".');
    expect(prepareBatchRequest(['Closures', 'Escopo', 'Hoisting'])).toBe(
      'Prepare os próximos passos do meu caminho no Lume: a base e um exercício de Closures, Escopo e Hoisting.',
    );
    expect(prepareBatchRequest(['Closures'])).toBe('Prepare os próximos passos do meu caminho no Lume: a base e um exercício de Closures.');
  });
});
