import { describe, expect, it } from 'vitest';
import { seededRng } from './random';
import { buildQuestionSession, buildSession, countDue, nextReviewDay, pickQuestion } from './session';
import { concept, mastery, question } from './test-fixtures';

const today = '2026-05-10';

describe('buildSession', () => {
  it('includes only concepts that have at least one active question', () => {
    const items = buildSession({
      concepts: [concept('a'), concept('b'), concept('c')],
      questions: [question('qa', 'a'), question('qc', 'c', { retiredAt: '2026-02-01T00:00:00Z' })],
      mastery: [],
      today,
      dailyGoal: 10,
    });
    expect(items).toEqual([{ conceptId: 'a', questionId: 'qa' }]);
  });

  it('treats a concept without mastery as box 0, due today', () => {
    const items = buildSession({
      concepts: [concept('known'), concept('new')],
      questions: [question('q1', 'known'), question('q2', 'new')],
      mastery: [mastery('known', { box: 2, dueOn: today })],
      today,
      dailyGoal: 10,
    });
    expect(items.map((item) => item.conceptId)).toEqual(['new', 'known']);
  });

  it('skips concepts due in the future', () => {
    const items = buildSession({
      concepts: [concept('a'), concept('b')],
      questions: [question('qa', 'a'), question('qb', 'b')],
      mastery: [mastery('a', { box: 3, dueOn: '2026-05-11' }), mastery('b', { box: 3, dueOn: '2026-05-09' })],
      today,
      dailyGoal: 10,
    });
    expect(items.map((item) => item.conceptId)).toEqual(['b']);
  });

  it('orders by box, then most overdue, then catalog position, and stops at the daily goal', () => {
    const concepts = ['a', 'b', 'c', 'd', 'e'].map((id, index) => concept(id, index + 1));
    const items = buildSession({
      concepts,
      questions: concepts.map((c) => question(`q-${c.id}`, c.id)),
      mastery: [
        mastery('a', { box: 3, dueOn: '2026-05-01' }),
        mastery('b', { box: 1, dueOn: '2026-05-09' }),
        mastery('c', { box: 1, dueOn: '2026-05-02' }),
        mastery('d', { box: 2, dueOn: today }),
      ],
      today,
      dailyGoal: 4,
    });
    expect(items.map((item) => item.conceptId)).toEqual(['e', 'c', 'b', 'd']);
  });

  it('avoids the question seen last time when the concept has another', () => {
    const questions = [question('q1', 'a'), question('q2', 'a')];
    for (let seed = 0; seed < 50; seed++) {
      const [item] = buildSession({
        concepts: [concept('a')],
        questions,
        mastery: [mastery('a', { lastQuestionId: 'q1', dueOn: today })],
        today,
        dailyGoal: 5,
        rng: seededRng(seed),
      });
      expect(item?.questionId).toBe('q2');
    }
  });

  it('asks another question on the day after a wrong answer', () => {
    // A wrong answer leaves its question as the concept's last one, due tomorrow.
    const questions = ['q1', 'q2', 'q3'].map((id) => question(id, 'a'));
    for (let seed = 0; seed < 30; seed++) {
      const [item] = buildSession({
        concepts: [concept('a')],
        questions,
        mastery: [mastery('a', { box: 1, wrongCount: 1, lastQuestionId: 'q2', dueOn: '2026-05-10' })],
        today,
        dailyGoal: 5,
        rng: seededRng(seed),
      });
      expect(item?.questionId).not.toBe('q2');
    }
  });

  it('repeats the last question when it is the only one', () => {
    const [item] = buildSession({
      concepts: [concept('a')],
      questions: [question('q1', 'a')],
      mastery: [mastery('a', { lastQuestionId: 'q1', dueOn: today })],
      today,
      dailyGoal: 5,
    });
    expect(item?.questionId).toBe('q1');
  });

  it('picks among the questions at random', () => {
    const questions = ['q1', 'q2', 'q3'].map((id) => question(id, 'a'));
    const rng = seededRng(3);
    const picked = new Set(Array.from({ length: 60 }, () => pickQuestion(questions, null, rng)?.id));
    expect(picked).toEqual(new Set(['q1', 'q2', 'q3']));
  });
});

describe('buildSession with preferred questions', () => {
  const concepts = ['a', 'b', 'c'].map((id, index) => concept(id, index + 1));
  const questions = [question('qa', 'a'), question('qb-old', 'b'), question('qb-new', 'b'), question('qc', 'c')];

  it('puts the due concepts with a preferred question first and asks that question', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const items = buildSession({ concepts, questions, mastery: [], today, dailyGoal: 2, prefer: new Set(['qb-new']), rng: seededRng(seed) });
      expect(items[0]).toEqual({ conceptId: 'b', questionId: 'qb-new' });
      expect(items).toHaveLength(2);
    }
  });

  it('never brings in a concept that is not due', () => {
    const items = buildSession({
      concepts,
      questions,
      mastery: [mastery('b', { box: 3, dueOn: '2026-05-20' })],
      today,
      dailyGoal: 10,
      prefer: new Set(['qb-new']),
    });
    expect(items.map((item) => item.conceptId)).toEqual(['a', 'c']);
  });

  it('never prefers the question answered last time, so it does not come right back', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const items = buildSession({
        concepts,
        questions,
        mastery: [mastery('b', { lastQuestionId: 'qb-new', dueOn: today })],
        today,
        dailyGoal: 10,
        prefer: new Set(['qb-new']),
        rng: seededRng(seed),
      });
      expect(items.find((item) => item.conceptId === 'b')?.questionId).toBe('qb-old');
    }
  });

  it('keeps the usual order without preferences', () => {
    const items = buildSession({ concepts, questions, mastery: [], today, dailyGoal: 10, prefer: new Set() });
    expect(items.map((item) => item.conceptId)).toEqual(['a', 'b', 'c']);
  });
});

describe('buildQuestionSession', () => {
  it('asks exactly these questions in this order, due or not', () => {
    const questions = [question('q1', 'a'), question('q2', 'b'), question('q3', 'c')];
    expect(buildQuestionSession(questions, ['q3', 'q1'])).toEqual([
      { conceptId: 'c', questionId: 'q3' },
      { conceptId: 'a', questionId: 'q1' },
    ]);
  });

  it('leaves out retired, unknown and repeated ids', () => {
    const questions = [question('q1', 'a'), question('q2', 'b', { retiredAt: '2026-05-01T00:00:00Z' })];
    expect(buildQuestionSession(questions, ['q1', 'q2', 'nope', 'q1']).map((item) => item.questionId)).toEqual(['q1']);
  });

  it('marks the later questions of a concept as extra, so the concept moves once', () => {
    const questions = [question('q1', 'a'), question('q2', 'b'), question('q3', 'a')];
    expect(buildQuestionSession(questions, ['q1', 'q2', 'q3'])).toEqual([
      { conceptId: 'a', questionId: 'q1' },
      { conceptId: 'b', questionId: 'q2' },
      { conceptId: 'a', questionId: 'q3', extra: true },
    ]);
  });
});

describe('countDue', () => {
  it('ignores the daily goal', () => {
    const concepts = Array.from({ length: 25 }, (_, i) => concept(`c${i}`, i));
    const questions = concepts.map((c) => question(`q-${c.id}`, c.id));
    expect(countDue({ concepts, questions, mastery: [], today })).toBe(25);
  });
});

describe('nextReviewDay', () => {
  it('is null without questions', () => {
    expect(nextReviewDay([], [], today)).toBeNull();
  });

  it('is the earliest due day among concepts with questions', () => {
    const questions = [question('q1', 'a'), question('q2', 'b'), question('q3', 'c', { retiredAt: today })];
    const rows = [
      { conceptId: 'a', dueOn: '2026-05-20' },
      { conceptId: 'b', dueOn: '2026-05-13' },
      { conceptId: 'c', dueOn: '2026-05-11' },
    ];
    expect(nextReviewDay(questions, rows, today)).toBe('2026-05-13');
  });

  it('is today for a concept never reviewed', () => {
    expect(nextReviewDay([question('q1', 'a')], [], today)).toBe(today);
  });
});
