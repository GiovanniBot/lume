import type { Concept, Mastery, Question } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { masteryCounts, upcomingReviews } from './mastery';

const concept = (id: string): Concept =>
  ({ id, ownerId: null, track: 'js', chapter: 'c', title: id.toUpperCase(), summary: 's', depth: 'essential', position: 0, prerequisites: [] });
const question = (conceptId: string): Question => ({ conceptId }) as Question;
const row = (conceptId: string, box: number, dueOn: string): Mastery => ({ conceptId, box, dueOn }) as Mastery;

const concepts = ['a', 'b', 'c', 'd', 'e'].map(concept);
const questions = ['a', 'b', 'c', 'd'].map(question);

describe('masteryCounts', () => {
  it('counts concepts by colour, grey without questions', () => {
    const mastery = [row('a', 5, '2026-06-01'), row('b', 2, '2026-05-12'), row('c', 0, '2026-05-10')];
    expect(masteryCounts(concepts, questions, mastery)).toEqual({ green: 1, yellow: 1, red: 2, grey: 1 });
  });
});

describe('upcomingReviews', () => {
  it('lists reviews after today, soonest first, only for concepts with questions', () => {
    const mastery = [row('a', 4, '2026-05-20'), row('b', 2, '2026-05-12'), row('c', 1, '2026-05-10'), row('e', 1, '2026-05-11')];
    const upcoming = upcomingReviews(concepts, questions, mastery, '2026-05-10');
    expect(upcoming.map((item) => [item.conceptId, item.dueOn, item.color])).toEqual([
      ['b', '2026-05-12', 'yellow'],
      ['a', '2026-05-20', 'green'],
    ]);
    expect(upcoming[0]?.title).toBe('B');
  });

  it('respects the limit', () => {
    const mastery = ['a', 'b', 'c', 'd'].map((id, index) => row(id, 1, `2026-05-1${index + 1}`));
    expect(upcomingReviews(concepts, questions, mastery, '2026-05-10', 2)).toHaveLength(2);
  });
});
