import type { Concept, Exercise, Question } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { findNews, latestCreatedAt, newsChips, newsCutoff, newsTitle, type News } from './news';

const now = new Date('2026-12-06T12:00:00Z');

function question(id: string, conceptId: string, createdAt: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    userId: 'u1',
    conceptId,
    prompt: 'Pergunta?',
    code: null,
    correctAnswer: 'certa',
    wrongAnswers: ['a', 'b', 'c', 'd'],
    explanation: '',
    source: 'agent',
    createdAt,
    retiredAt: null,
    ...overrides,
  };
}

function exercise(id: string, conceptId: string, createdAt: string, overrides: Partial<Exercise> = {}): Exercise {
  return {
    id,
    userId: 'u1',
    conceptId,
    language: 'javascript',
    title: `Exercício ${id}`,
    prompt: '',
    starterCode: '',
    tests: [],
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

const concept = (id: string): Concept => ({
  id,
  ownerId: null,
  track: 'js',
  chapter: 'functions',
  title: `Conceito ${id}`,
  summary: '',
  depth: 'essential',
  position: 1,
  prerequisites: [],
});

const never = { seenAt: null, seenIds: [] };

describe('what is new', () => {
  it('on the first visit, counts what was created in the last 3 days', () => {
    expect(newsCutoff(never, now)).toBe('2026-12-03T12:00:00.000Z');
    const news = findNews(
      {
        questions: [question('old', 'a', '2026-12-03T11:59:59Z'), question('recent', 'a', '2026-12-03T12:00:01Z')],
        exercises: [exercise('e-old', 'b', '2026-11-30T00:00:00Z'), exercise('e-new', 'b', '2026-12-05T00:00:00Z')],
      },
      never,
      now,
    );
    expect(news.questions.map((q) => q.id)).toEqual(['recent']);
    expect(news.exercises.map((e) => e.id)).toEqual(['e-new']);
    expect(news.count).toBe(2);
  });

  it('after a visit, counts only what came after the "seen up to" mark, whatever its age', () => {
    const seen = { seenAt: '2026-11-20T00:00:00Z', seenIds: [] };
    const news = findNews(
      { questions: [question('q1', 'a', '2026-11-19T23:00:00Z'), question('q2', 'a', '2026-11-25T00:00:00Z')], exercises: [] },
      seen,
      now,
    );
    expect(news.questions.map((q) => q.id)).toEqual(['q2']);
  });

  it('compares Postgres timestamps with microseconds and an offset', () => {
    const seen = { seenAt: '2026-12-06T10:00:00.000Z', seenIds: [] };
    const news = findNews({ questions: [question('q', 'a', '2026-12-06 10:00:00.123456+00')], exercises: [] }, seen, now);
    expect(news.count).toBe(1);
  });

  it('leaves out retired items, items seen one by one and exercises already started', () => {
    const at = '2026-12-06T11:00:00Z';
    const news = findNews(
      {
        questions: [question('retired', 'a', at, { retiredAt: at }), question('opened', 'a', at), question('fresh', 'a', at)],
        exercises: [
          exercise('started', 'b', at, { code: 'let x' }),
          exercise('ran', 'b', at, { attempts: 1 }),
          exercise('seen', 'b', at),
          exercise('new', 'b', at),
        ],
      },
      { seenAt: '2026-12-06T10:00:00Z', seenIds: ['opened', 'seen'] },
      now,
    );
    expect(news.questions.map((q) => q.id)).toEqual(['fresh']);
    expect(news.exercises.map((e) => e.id)).toEqual(['new']);
  });

  it('nothing is new after dismissing up to the newest item', () => {
    const items = { questions: [question('q', 'a', '2026-12-06T12:00:05Z')], exercises: [exercise('e', 'b', '2026-12-06T11:00:00Z')] };
    // The server's clock may be a few seconds ahead of the device's.
    const upTo = latestCreatedAt([...items.questions, ...items.exercises], now);
    expect(upTo).toBe('2026-12-06T12:00:05.000Z');
    expect(findNews(items, { seenAt: upTo, seenIds: [] }, now).count).toBe(0);
  });

  it('orders the concepts by how many new questions they got, and adds the exercises’ concepts for the map', () => {
    const at = (minute: number) => `2026-12-06T11:${String(minute).padStart(2, '0')}:00Z`;
    const news = findNews(
      {
        questions: [question('1', 'a', at(1)), question('2', 'b', at(2)), question('3', 'b', at(3)), question('4', 'c', at(4))],
        exercises: [exercise('e', 'd', at(5))],
      },
      never,
      now,
    );
    expect(news.questionConceptIds).toEqual(['b', 'a', 'c']);
    expect([...news.conceptIds]).toEqual(['b', 'a', 'c', 'd']);
  });
});

describe('the card', () => {
  const some = (count: number) => Array.from({ length: count }, (_, index) => index);
  const title = (q: number, e: number) =>
    newsTitle({
      questions: some(q).map((index) => question(`q${index}`, 'a', '2026-12-06T11:00:00Z')),
      exercises: some(e).map((index) => exercise(`e${index}`, 'a', '2026-12-06T11:00:00Z')),
    });

  it('says what arrived, in the singular and the plural', () => {
    expect(title(13, 0)).toBe('Seu agente preparou 13 perguntas novas');
    expect(title(1, 0)).toBe('Seu agente preparou 1 pergunta nova');
    expect(title(13, 2)).toBe('Seu agente preparou 13 perguntas novas e 2 exercícios de código');
    expect(title(1, 1)).toBe('Seu agente preparou 1 pergunta nova e 1 exercício de código');
    expect(title(0, 2)).toBe('2 exercícios de código novos');
    expect(title(0, 1)).toBe('1 exercício de código novo');
    expect(title(0, 0)).toBe('');
  });

  it('shows at most 4 concept chips and counts the rest', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const news: Pick<News, 'questionConceptIds'> = { questionConceptIds: ids };
    const { chips, more } = newsChips(news, ids.map(concept));
    expect(chips.map((c) => c.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(more).toBe(2);
    expect(newsChips({ questionConceptIds: ['a', 'gone'] }, [concept('a')])).toEqual({ chips: [concept('a')], more: 0 });
  });
});
