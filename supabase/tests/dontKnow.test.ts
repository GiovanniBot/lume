import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, createDb, createToken, createUser, insertQuestion, userQuery, withoutTriggers } from './db.ts';

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});

async function rpc<T = unknown>(fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
  return asAnon(db, async (tx) => (await tx.query<{ result: T }>(`select public.${fn}(${placeholders}) as result`, args)).rows[0]!.result);
}

describe('"Não sei" answers', () => {
  it('are saved by the learner as a wrong answer with no option, and default to false', async () => {
    const userId = await createUser(db);
    const questionId = await insertQuestion(db, userId);
    await userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer, dont_know) values ($1, false, '', true)`, [questionId]);
    await userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer) values ($1, false, 'e1')`, [questionId]);
    const rows = await userQuery<{ dont_know: boolean; chosen_answer: string }>(
      db,
      userId,
      'select dont_know, chosen_answer from public.answers order by dont_know desc',
    );
    expect(rows).toEqual([
      { dont_know: true, chosen_answer: '' },
      { dont_know: false, chosen_answer: 'e1' },
    ]);
  });

  it('cannot be right or carry an option', async () => {
    const userId = await createUser(db);
    const questionId = await insertQuestion(db, userId);
    await expect(
      userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer, dont_know) values ($1, true, '', true)`, [questionId]),
    ).rejects.toThrow(/answer_dont_know_is_wrong_with_no_option/);
    await expect(
      userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer, dont_know) values ($1, false, 'e1', true)`, [questionId]),
    ).rejects.toThrow(/answer_dont_know_is_wrong_with_no_option/);
  });

  it('reach the agent flagged, count towards reinforcement and stay out of the top wrong answers', async () => {
    const userId = await createUser(db);
    const token = await createToken(db, userId);
    const questionId = await insertQuestion(db, userId, { concept_id: 'js-closures', prompt: 'O que é closure?', correct_answer: 'certa' });
    const answer = (correct: boolean, chosen: string, dontKnow: boolean, daysAgo: number) =>
      withoutTriggers(
        db,
        `insert into public.answers (user_id, question_id, concept_id, correct, chosen_answer, dont_know, answered_at)
         values ($1, $2, 'js-closures', $3, $4, $5, now() - $6 * interval '1 day')`,
        [userId, questionId, correct, chosen, dontKnow, daysAgo],
      );
    // An old "Não sei" outside the 14 days, then two recent ones around a wrong pick.
    await answer(false, '', true, 20);
    await answer(false, '', true, 3);
    await answer(false, 'undefined', false, 2);
    await answer(false, '', true, 1);

    const context = await rpc<{ recentMistakes: Record<string, unknown>[]; reinforcement: Record<string, unknown>[] }>('agent_get_context', [token]);
    expect(context.recentMistakes.map(({ chosenAnswer, dontKnow }) => ({ chosenAnswer, dontKnow }))).toEqual([
      { chosenAnswer: '', dontKnow: true },
      { chosenAnswer: 'undefined', dontKnow: false },
      { chosenAnswer: '', dontKnow: true },
      { chosenAnswer: '', dontKnow: true },
    ]);
    expect(context.reinforcement).toEqual([
      expect.objectContaining({ conceptId: 'js-closures', wrongCount: 3, dontKnowCount: 2, topWrongAnswers: ['undefined'] }),
    ]);
  });

  it('alone still ask for reinforcement, with no top wrong answers', async () => {
    const userId = await createUser(db);
    const token = await createToken(db, userId);
    const questionId = await insertQuestion(db, userId, { concept_id: 'js-scope' });
    await userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer, dont_know) values ($1, false, '', true)`, [questionId]);
    const context = await rpc<{ reinforcement: Record<string, unknown>[] }>('agent_get_context', [token]);
    expect(context.reinforcement).toEqual([
      expect.objectContaining({ conceptId: 'js-scope', wrongCount: 1, dontKnowCount: 1, topWrongAnswers: [] }),
    ]);
  });
});
