import type { Concept, Exercise } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { describe, expect, it } from 'vitest';
import {
  exerciseDetail,
  exercisesSubtitle,
  filterGroups,
  filterTracks,
  FROM_EXERCISES,
  groupExercises,
  openedFromExercises,
} from './exercisesList';

const concepts = new Map<string, Concept>(CONCEPT_CATALOG.map((concept) => [concept.id, concept]));
const jsConcept = CONCEPT_CATALOG.find((concept) => concept.track === 'js')!;
const tsConcept = CONCEPT_CATALOG.find((concept) => concept.track === 'ts')!;

function exercise(id: string, overrides: Partial<Exercise> = {}): Exercise {
  return {
    id,
    userId: 'u',
    conceptId: jsConcept.id,
    language: 'javascript',
    title: id,
    prompt: 'p',
    starterCode: '',
    tests: [{ name: 't', code: 'expect(1).toBe(1)' }],
    hints: [],
    createdAt: '2026-05-01T00:00:00Z',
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

const ids = (list: Exercise[]) => list.map((item) => item.id);

describe('groupExercises', () => {
  it('splits by state, leaves retired ones out and lists the latest solved first', () => {
    const groups = groupExercises([
      exercise('new-2', { createdAt: '2026-05-03T00:00:00Z' }),
      exercise('new-1', { createdAt: '2026-05-02T00:00:00Z' }),
      exercise('started', { attempts: 2 }),
      exercise('edited', { code: 'x', createdAt: '2026-05-04T00:00:00Z' }),
      exercise('solved-old', { passedAt: '2026-05-05T00:00:00Z' }),
      exercise('solved-new', { passedAt: '2026-05-09T00:00:00+00:00' }),
      exercise('retired', { retiredAt: '2026-05-06T00:00:00Z' }),
    ]);
    expect(ids(groups.started)).toEqual(['started', 'edited']);
    expect(ids(groups.fresh)).toEqual(['new-1', 'new-2']);
    expect(ids(groups.solved)).toEqual(['solved-new', 'solved-old']);
  });
});

describe('exercisesSubtitle', () => {
  it('counts open and solved, in the singular too, and leaves out zeros', () => {
    expect(exercisesSubtitle(groupExercises([exercise('a'), exercise('b', { attempts: 1 }), exercise('c', { passedAt: '2026-05-05T00:00:00Z' })]))).toBe(
      '2 em aberto · 1 resolvido',
    );
    expect(exercisesSubtitle(groupExercises([exercise('a')]))).toBe('1 em aberto');
    expect(exercisesSubtitle(groupExercises([exercise('a', { passedAt: 'x' }), exercise('b', { passedAt: 'y' })]))).toBe('2 resolvidos');
    expect(exercisesSubtitle(groupExercises([exercise('a', { retiredAt: '2026-05-06T00:00:00Z' })]))).toBe('');
  });
});

describe('exerciseDetail', () => {
  it('names the track and the concept', () => {
    expect(exerciseDetail(exercise('a'), concepts)).toBe(`JavaScript · ${jsConcept.title}`);
    expect(exerciseDetail(exercise('a', { conceptId: 'nao-existe' }), concepts)).toBeUndefined();
  });
});

describe('filterTracks and filterGroups', () => {
  it('offers no filter while the open exercises are in one track', () => {
    const groups = groupExercises([exercise('a'), exercise('b', { conceptId: tsConcept.id, passedAt: '2026-05-05T00:00:00Z' })]);
    expect(filterTracks(groups, concepts)).toEqual([]);
  });

  it('offers every track with exercises, in the map order, once open ones span two', () => {
    const groups = groupExercises([
      exercise('ts', { conceptId: tsConcept.id }),
      exercise('js'),
      exercise('ts-solved', { conceptId: tsConcept.id, passedAt: '2026-05-05T00:00:00Z' }),
    ]);
    expect(filterTracks(groups, concepts)).toEqual(['js', 'ts']);
    const onlyTs = filterGroups(groups, 'ts', concepts);
    expect(ids(onlyTs.fresh)).toEqual(['ts']);
    expect(ids(onlyTs.solved)).toEqual(['ts-solved']);
    expect(filterGroups(groups, null, concepts)).toBe(groups);
  });
});

describe('openedFromExercises', () => {
  it('recognises only the Código tab state', () => {
    expect(openedFromExercises(FROM_EXERCISES)).toBe(true);
    expect(openedFromExercises(null)).toBe(false);
    expect(openedFromExercises({ from: '/hoje' })).toBe(false);
    expect(openedFromExercises('codigo')).toBe(false);
  });
});
