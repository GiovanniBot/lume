import type { Exercise, Lesson, Question } from '@lume/core';
import { describe, expect, it, vi } from 'vitest';
import type { NewItem } from '../DataStore';
import { mergeNewItem } from '../newItems';
import { subscribeNewItems, type RealtimeClient } from './realtime';
import { toLesson, toQuestion, type ExerciseRow, type LessonRow, type QuestionRow } from './rows';

type Handler = (payload: { new: unknown }) => void;

/** A stand-in for a Supabase Realtime channel that records its listeners, so a test can fire INSERTs. */
function fakeClient() {
  const handlers = new Map<string, Handler>();
  const filters: unknown[] = [];
  const channel = {
    on: vi.fn((_type: string, filter: { table: string }, handler: Handler) => {
      filters.push(filter);
      handlers.set(filter.table, handler);
      return channel;
    }),
    subscribe: vi.fn(() => channel),
  };
  const client = { channel: vi.fn(() => channel), removeChannel: vi.fn(async () => 'ok') };
  const insert = (table: string, row: unknown) => handlers.get(table)!({ new: row });
  return { client: client as unknown as RealtimeClient, raw: client, channel, filters, insert };
}

const questionRow: QuestionRow = {
  id: 'q-new',
  user_id: 'u1',
  concept_id: 'js-closures',
  prompt: 'O que imprime?',
  code: null,
  correct_answer: '1',
  wrong_answers: ['2', '3', '4', '5'],
  explanation: 'Porque sim.',
  source: 'agent',
  created_at: '2026-12-06T12:00:00.123456+00:00',
  retired_at: null,
};

const exerciseRow: ExerciseRow = {
  id: 'e-new',
  user_id: 'u1',
  concept_id: 'js-closures',
  language: 'javascript',
  title: 'Contador com closure',
  prompt: 'Escreva…',
  starter_code: 'function contador() {}',
  tests: [{ name: 'conta', code: 'expect(1).toBe(1)' }],
  hints: [],
  created_at: '2026-12-06T12:00:01+00:00',
  retired_at: null,
  code: null,
  attempts: 0,
  passed_at: null,
  last_run_at: null,
  last_passed: null,
  last_total: null,
};

const lessonRow: LessonRow = {
  id: 'l-new',
  user_id: 'u1',
  concept_id: 'js-closures',
  title: 'Closures',
  body: 'Uma closure lembra.',
  reason: 'reinforcement',
  created_at: '2026-12-06T12:00:02+00:00',
  retired_at: null,
  read_at: null,
};

describe('live arrival (Supabase Realtime)', () => {
  it('listens to INSERTs on the learner’s questions, exercises and lessons and leaves the channel when stopped', () => {
    const fake = fakeClient();
    const stop = subscribeNewItems(fake.client, 'u1', () => {});
    expect(fake.filters).toEqual([
      { event: 'INSERT', schema: 'public', table: 'questions', filter: 'user_id=eq.u1' },
      { event: 'INSERT', schema: 'public', table: 'exercises', filter: 'user_id=eq.u1' },
      { event: 'INSERT', schema: 'public', table: 'lessons', filter: 'user_id=eq.u1' },
    ]);
    expect(fake.channel.subscribe).toHaveBeenCalledTimes(1);
    stop();
    expect(fake.raw.removeChannel).toHaveBeenCalledWith(fake.channel);
  });

  it('merges inserted rows into the loaded data, once each', () => {
    const fake = fakeClient();
    const older = { ...toLesson(lessonRow), id: 'l-old', createdAt: '2026-12-01T00:00:00Z' };
    const other = { ...toLesson(lessonRow), id: 'l-other', conceptId: 'js-loops' };
    let data: { questions: Question[]; exercises: Exercise[]; lessons: Lesson[] } = { questions: [], exercises: [], lessons: [older, other] };
    const received: NewItem[] = [];
    subscribeNewItems(fake.client, 'u1', (item) => {
      received.push(item);
      data = mergeNewItem(data, item);
    });

    fake.insert('questions', questionRow);
    fake.insert('exercises', exerciseRow);
    fake.insert('lessons', lessonRow);
    // The same row again (a refetch on focus raced the live insert) changes nothing.
    fake.insert('questions', questionRow);
    fake.insert('lessons', lessonRow);

    expect(received.map((item) => item.kind)).toEqual(['question', 'exercise', 'lesson', 'question', 'lesson']);
    expect(data.questions).toEqual([
      expect.objectContaining({ id: 'q-new', conceptId: 'js-closures', createdAt: '2026-12-06T12:00:00.123456+00:00', retiredAt: null }),
    ]);
    expect(data.exercises).toEqual([expect.objectContaining({ id: 'e-new', title: 'Contador com closure', attempts: 0 })]);
    // The new lesson replaces the concept's previous one (the database retired it); other concepts keep theirs.
    expect(data.lessons).toEqual([
      other,
      { id: 'l-new', userId: 'u1', conceptId: 'js-closures', title: 'Closures', body: 'Uma closure lembra.', reason: 'reinforcement', createdAt: '2026-12-06T12:00:02+00:00', retiredAt: null, readAt: null },
    ]);
  });

  it('keeps the same data object when nothing changes, and ignores a retired question', () => {
    const data = { questions: [], exercises: [], lessons: [] };
    expect(mergeNewItem(data, { kind: 'question', question: { ...toQuestion(questionRow), retiredAt: '2026-12-06T12:00:00Z' } })).toBe(data);
  });
});

