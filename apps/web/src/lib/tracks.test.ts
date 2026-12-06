import { TRACKS, type Concept, type MasteryColor, type Mastery, type Question } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { nextConcept, orderTracks, trackProgress } from './tracks';

const concept = (id: string, position: number, prerequisites: string[] = [], track: Concept['track'] = 'js'): Concept => ({
  id,
  ownerId: null,
  track,
  chapter: 'c',
  title: id,
  summary: 's',
  depth: 'essential',
  position,
  prerequisites,
});
const question = (conceptId: string): Question => ({ conceptId }) as Question;
const row = (conceptId: string, box: number): Mastery => ({ conceptId, box, dueOn: '2026-05-10' }) as Mastery;
const colors = (entries: Record<string, MasteryColor>) => new Map(Object.entries(entries));

describe('trackProgress', () => {
  it('counts every track, empty ones included', () => {
    const concepts = [concept('a', 1), concept('b', 2), concept('c', 1, [], 'css')];
    const progress = trackProgress(concepts, [question('a'), question('c')], [row('a', 5), row('c', 1)]);
    expect(Object.keys(progress)).toEqual([...TRACKS]);
    expect(progress.js).toEqual({ total: 2, counts: { green: 1, yellow: 0, red: 0, grey: 1 } });
    expect(progress.css).toEqual({ total: 1, counts: { green: 0, yellow: 0, red: 1, grey: 0 } });
    expect(progress.react).toEqual({ total: 0, counts: { green: 0, yellow: 0, red: 0, grey: 0 } });
  });
});

describe('nextConcept', () => {
  it('picks the first unstarted concept whose prerequisites in the track were started', () => {
    const concepts = [concept('c', 3, ['b']), concept('a', 1), concept('b', 2, ['a'])];
    expect(nextConcept(concepts, colors({ a: 'green' }))?.id).toBe('b');
  });

  it('skips unstarted concepts whose prerequisites in the track are still unstarted', () => {
    // 'b' is first but depends on 'c', which has no questions yet; 'c' itself is ready.
    const concepts = [concept('b', 1, ['c']), concept('c', 2)];
    expect(nextConcept(concepts, colors({}))?.id).toBe('c');
  });

  it('ignores prerequisites from other tracks', () => {
    expect(nextConcept([concept('a', 1, ['css-x'])], colors({}))?.id).toBe('a');
  });

  it('falls back to the first concept still being learned when everything was started', () => {
    const concepts = [concept('a', 1), concept('b', 2), concept('c', 3)];
    expect(nextConcept(concepts, colors({ a: 'green', b: 'yellow', c: 'red' }))?.id).toBe('b');
  });

  it('returns undefined when everything is green', () => {
    expect(nextConcept([concept('a', 1)], colors({ a: 'green' }))).toBeUndefined();
    expect(nextConcept([], colors({}))).toBeUndefined();
  });
});

describe('orderTracks', () => {
  it('puts the chosen tracks first, in map order', () => {
    const ordered = orderTracks(['react', 'css']);
    expect(ordered.slice(0, 3)).toEqual(['css', 'react', 'web']);
    expect(ordered).toHaveLength(TRACKS.length);
  });

  it('keeps map order when nothing was chosen', () => {
    expect(orderTracks(null)).toEqual([...TRACKS]);
    expect(orderTracks([])).toEqual([...TRACKS]);
  });
});
