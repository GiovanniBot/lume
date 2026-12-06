import type { Mastery, Question } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { describe, expect, it } from 'vitest';
import { daysAway, nextStudyConcept, planToday, type StudyData } from './today';

const now = new Date('2026-05-10T15:00:00Z');
const question = (id: string, conceptId: string): Question => ({
  id,
  userId: 'u',
  conceptId,
  prompt: 'p',
  code: null,
  correctAnswer: 'c',
  wrongAnswers: ['a', 'b', 'd', 'e'],
  explanation: 'x',
  source: 'import',
  createdAt: '2026-05-01T00:00:00Z',
  retiredAt: null,
});
const reviewed = (conceptId: string, at: string, dueOn: string): Mastery => ({
  userId: 'u',
  conceptId,
  box: 1,
  dueOn,
  correctCount: 1,
  wrongCount: 0,
  lastQuestionId: null,
  lastReviewedAt: at,
});

function data(overrides: Partial<StudyData>): StudyData {
  return {
    profile: { userId: 'u', displayName: '', learningProfile: '', interests: [], dailyGoal: 3, reminderTime: null, timezone: 'UTC', studyTracks: null },
    concepts: [...CONCEPT_CATALOG],
    questions: [],
    mastery: [],
    studyDays: [],
    ...overrides,
  };
}

describe('planToday', () => {
  it('has nothing to do without questions', () => {
    expect(planToday(data({}), now)).toMatchObject({ hasQuestions: false, due: 0, sessionSize: 0, nextReview: null });
  });

  it('caps the session at what is left of the daily goal', () => {
    const ids = ['js-variables', 'js-types', 'js-operators', 'js-conditionals', 'js-loops'];
    const plan = planToday(
      data({
        questions: ids.map((id, i) => question(`q${i}`, id)),
        mastery: [reviewed('js-variables', '2026-05-10T09:00:00Z', '2026-05-11')],
        studyDays: [{ userId: 'u', day: '2026-05-10', reviews: 1 }],
      }),
      now,
    );
    expect(plan).toMatchObject({ due: 4, done: 1, sessionSize: 2, streak: 1, nextReview: '2026-05-10' });
    expect(plan.week.at(-1)).toEqual({ day: '2026-05-10', studied: true });
  });

  it('has an empty session once the goal is met, even with concepts still due', () => {
    const base = data({});
    const plan = planToday(
      {
        ...base,
        profile: { ...base.profile, dailyGoal: 1 },
        questions: [question('q1', 'js-types'), question('q2', 'js-variables')],
        mastery: [reviewed('js-variables', '2026-05-10T09:00:00Z', '2026-05-11')],
      },
      now,
    );
    expect(plan).toMatchObject({ due: 1, done: 1, sessionSize: 0 });
  });
});

describe('nextStudyConcept', () => {
  it('is the next concept of the first chosen track', () => {
    const base = data({});
    const first = CONCEPT_CATALOG.filter((c) => c.track === 'css').sort((a, b) => a.position - b.position)[0]!;
    const next = nextStudyConcept({ ...base, profile: { ...base.profile, studyTracks: ['css', 'js'] } });
    expect(next?.id).toBe(first.id);
  });

  it('is undefined with no chosen tracks', () => {
    const base = data({});
    expect(nextStudyConcept({ ...base, profile: { ...base.profile, studyTracks: [] } })).toBeUndefined();
  });
});

describe('daysAway', () => {
  const day = (d: string, reviews = 3) => ({ userId: 'u', day: d, reviews });

  it('counts the days since the last review', () => {
    expect(daysAway([day('2026-12-01'), day('2026-11-20')], '2026-12-04')).toBe(3);
    expect(daysAway([day('2026-12-03')], '2026-12-04')).toBe(1);
    expect(daysAway([day('2026-12-04')], '2026-12-04')).toBe(0);
  });

  it('is null without any review', () => {
    expect(daysAway([], '2026-12-04')).toBeNull();
    expect(daysAway([day('2026-12-01', 0)], '2026-12-04')).toBeNull();
  });
});
