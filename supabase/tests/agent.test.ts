import type { PGlite } from '@electric-sql/pglite';
import { LIMITS } from '@lume/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, createDb, createToken, createUser, userQuery, validQuestion } from './db.ts';

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});

/** Calls an RPC the way the MCP server will: with the anon key, the token as first argument. */
async function rpc<T = unknown>(fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
  return asAnon(db, async (tx) => (await tx.query<{ result: T }>(`select public.${fn}(${placeholders}) as result`, args)).rows[0]!.result);
}

async function learnerWithToken(metadata: Record<string, unknown> = {}) {
  const userId = await createUser(db, metadata);
  return { userId, token: await createToken(db, userId) };
}

describe('tokens', () => {
  it('rejects unknown, malformed and missing tokens with the same generic error', async () => {
    for (const token of ['lume_' + '0'.repeat(64), 'nada', '', null]) {
      await expect(rpc('agent_get_context', [token])).rejects.toThrow(/^invalid agent token$/);
    }
  });

  it('rejects a revoked token on every RPC', async () => {
    const { userId, token } = await learnerWithToken();
    await userQuery(db, userId, 'update public.agent_tokens set revoked_at = now()');
    const calls: [string, unknown[]][] = [
      ['agent_get_context', [token]],
      ['agent_list_questions', [token, 'js-closures']],
      ['agent_create_questions', [token, JSON.stringify([validQuestion])]],
      ['agent_retire_question', [token, '00000000-0000-0000-0000-000000000000']],
      ['agent_add_concept', [token, JSON.stringify({ slug: 'x-y', area: 'js', title: 'X' })]],
      ['agent_add_journal', [token, JSON.stringify({ kind: 'insight', text: 'x' })]],
      ['agent_update_profile', [token, 'x', null]],
    ];
    for (const [fn, args] of calls) await expect(rpc(fn, args), fn).rejects.toThrow(/invalid agent token/);
  });

  it('records when a token was last used', async () => {
    const { userId, token } = await learnerWithToken();
    await rpc('agent_get_context', [token]);
    const [row] = await userQuery(db, userId, 'select last_used_at is not null as used from public.agent_tokens');
    expect(row).toEqual({ used: true });
  });

  it('can only be created by a signed-in learner', async () => {
    await expect(asAnon(db, (tx) => tx.query(`select public.create_agent_token('x')`))).rejects.toThrow(/permission denied/);
  });
});

describe('agent_create_questions / agent_list_questions / agent_retire_question', () => {
  it('creates questions and lists them back', async () => {
    const { userId, token } = await learnerWithToken();
    const ids = await rpc<string[]>('agent_create_questions', [token, JSON.stringify([validQuestion, { ...validQuestion, code: '   ' }])]);
    expect(ids).toHaveLength(2);

    const listed = await rpc<Record<string, unknown>[]>('agent_list_questions', [token, 'js-closures']);
    expect(listed.map((q) => q.id)).toEqual(ids);
    expect(listed[0]).toMatchObject({ ...validQuestion });
    expect(listed[1]?.code).toBeNull();

    const [row] = await userQuery(db, userId, 'select source from public.questions where id = $1', [ids[0]]);
    expect(row).toEqual({ source: 'agent' });
  });

  it('rejects the whole batch when one question is invalid, naming its index', async () => {
    const { userId, token } = await learnerWithToken();
    const batch = [validQuestion, { ...validQuestion, wrongAnswers: ['a', 'b', 'c'] }];
    await expect(rpc('agent_create_questions', [token, JSON.stringify(batch)])).rejects.toThrow(
      /questions\[1\] rejected: .*question_wrong_answers_4_to_12_of_300_chars/,
    );
    expect(await userQuery(db, userId, 'select id from public.questions')).toEqual([]);
  });

  it('explains malformed input', async () => {
    const { token } = await learnerWithToken();
    await expect(rpc('agent_create_questions', [token, JSON.stringify({})])).rejects.toThrow(/non-empty array/);
    await expect(rpc('agent_create_questions', [token, JSON.stringify([{ ...validQuestion, wrongAnswers: 'a' }])])).rejects.toThrow(
      /wrongAnswers must be an array/,
    );
    await expect(rpc('agent_create_questions', [token, JSON.stringify([{ ...validQuestion, conceptId: 'nao-existe' }])])).rejects.toThrow(
      /unknown concept/,
    );
  });

  it('is held to the hourly limit like everyone else', async () => {
    const { token } = await learnerWithToken();
    const batch = Array.from({ length: LIMITS.questionsCreatedPerHour + 1 }, (_, i) => ({
      ...validQuestion,
      conceptId: i < 20 ? 'js-closures' : 'js-scope',
    }));
    await expect(rpc('agent_create_questions', [token, JSON.stringify(batch)])).rejects.toThrow(
      /questions\[40\] rejected: limit reached: at most 40 questions created per hour/,
    );
  });

  it('retires only the learner\'s own active questions', async () => {
    const ana = await learnerWithToken();
    const bruno = await learnerWithToken();
    const [id] = await rpc<string[]>('agent_create_questions', [ana.token, JSON.stringify([validQuestion])]);

    await expect(rpc('agent_retire_question', [bruno.token, id])).rejects.toThrow(/question not found/);
    await rpc('agent_retire_question', [ana.token, id]);
    expect(await rpc('agent_list_questions', [ana.token, 'js-closures'])).toEqual([]);
    await expect(rpc('agent_retire_question', [ana.token, id])).rejects.toThrow(/question not found/);
  });
});

describe('agent_add_concept', () => {
  it('adds a personal concept after the catalog and returns its id', async () => {
    const { userId, token } = await learnerWithToken();
    const id = await rpc<string>('agent_add_concept', [
      token,
      JSON.stringify({ slug: 'closures-na-cozinha', area: 'js', title: 'Closures na cozinha', summary: 'A receita lembra.', prerequisites: ['js-closures'] }),
    ]);
    expect(id).toMatch(/^closures-na-cozinha\.[0-9a-f]{6}$/);

    const [row] = await userQuery(db, userId, 'select owner_id, position, prerequisites from public.concepts where id = $1', [id]);
    expect(row).toEqual({ owner_id: userId, position: 21, prerequisites: ['js-closures'] });

    const created = await rpc<string[]>('agent_create_questions', [token, JSON.stringify([{ ...validQuestion, conceptId: id }])]);
    expect(created).toHaveLength(1);
  });

  it('refuses bad slugs, duplicates and unknown prerequisites', async () => {
    const { token } = await learnerWithToken();
    const add = (concept: object) => rpc('agent_add_concept', [token, JSON.stringify({ area: 'js', title: 'X', ...concept })]);
    await expect(add({ slug: 'Com Espaço' })).rejects.toThrow(/slug must be/);
    await add({ slug: 'repetido' });
    await expect(add({ slug: 'repetido' })).rejects.toThrow(/concept already exists/);
    await expect(add({ slug: 'outro', prerequisites: ['nao-existe'] })).rejects.toThrow(/unknown prerequisite: nao-existe/);
    await expect(add({ slug: 'outro', area: 'python' })).rejects.toThrow(/concept_area_is_known/);
  });
});

describe('agent_add_journal / agent_update_profile / agent_get_context', () => {
  it('builds the context the agent reads before teaching', async () => {
    const { userId, token } = await learnerWithToken({ display_name: 'Carla' });

    await rpc('agent_update_profile', [token, 'Aprende melhor com exemplos de cozinha.', ['culinária', 'futebol']]);
    await rpc('agent_update_profile', [token, null, null]);
    const entryId = await rpc<string>('agent_add_journal', [
      token,
      JSON.stringify({ conceptId: 'js-closures', kind: 'analogy', text: 'Closure é uma marmita.', learnerWords: true }),
    ]);
    expect(entryId).toMatch(/^[0-9a-f-]{36}$/);

    const [questionId] = await rpc<string[]>('agent_create_questions', [token, JSON.stringify([validQuestion])]);
    await userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer) values ($1, false, 'ReferenceError')`, [questionId]);
    await userQuery(db, userId, `insert into public.mastery (concept_id, box, due_on, wrong_count) values ('js-closures', 1, current_date + 1, 1)`);

    const context = await rpc<Record<string, unknown>>('agent_get_context', [token]);
    expect(context.profile).toEqual({
      displayName: 'Carla',
      learningProfile: 'Aprende melhor com exemplos de cozinha.',
      interests: ['culinária', 'futebol'],
      dailyGoal: 10,
      timezone: 'America/Sao_Paulo',
    });
    expect(context.recentMistakes).toEqual([
      expect.objectContaining({
        conceptId: 'js-closures',
        prompt: validQuestion.prompt,
        correctAnswer: '1',
        chosenAnswer: 'ReferenceError',
      }),
    ]);
    expect(context.journal).toEqual([
      expect.objectContaining({ id: entryId, kind: 'analogy', text: 'Closure é uma marmita.', learnerWords: true }),
    ]);
    expect(context.limits).toEqual(LIMITS);

    const concepts = context.concepts as Record<string, unknown>[];
    expect(concepts[0]?.id).toBe('js-variables');
    expect(concepts.find((c) => c.id === 'js-closures')).toMatchObject({ activeQuestions: 1, box: 1, wrongCount: 1, personal: false });
    expect(concepts.find((c) => c.id === 'js-scope')).toMatchObject({ activeQuestions: 0, box: null });
  });

  it('shows no data from other learners', async () => {
    const { token } = await learnerWithToken();
    const context = await rpc<Record<string, unknown[]>>('agent_get_context', [token]);
    expect(context.recentMistakes).toEqual([]);
    expect(context.journal).toEqual([]);
    expect(context.concepts!.every((c) => (c as { personal: boolean }).personal === false)).toBe(true);
  });

  it('keeps the profile limits', async () => {
    const { token } = await learnerWithToken();
    await expect(rpc('agent_update_profile', [token, null, Array.from({ length: 13 }, (_, i) => `t${i}`)])).rejects.toThrow(
      /profile_interests/,
    );
    await expect(rpc('agent_add_journal', [token, JSON.stringify({ kind: 'diario', text: 'x' })])).rejects.toThrow(/journal_kind/);
  });
});

describe('delete_my_data', () => {
  it('erases the learner\'s study data and keeps other learners untouched', async () => {
    const ana = await learnerWithToken({ display_name: 'Ana' });
    const bruno = await learnerWithToken();
    for (const { token } of [ana, bruno]) {
      await rpc('agent_create_questions', [token, JSON.stringify([validQuestion])]);
      await rpc('agent_add_journal', [token, JSON.stringify({ kind: 'insight', text: 'x' })]);
      await rpc('agent_add_concept', [token, JSON.stringify({ slug: 'meu', area: 'js', title: 'Meu' })]);
    }

    await userQuery(db, ana.userId, 'select public.delete_my_data()');

    for (const table of ['questions', 'journal', 'agent_tokens']) {
      expect(await userQuery(db, ana.userId, `select id from public.${table}`), table).toEqual([]);
      expect(await userQuery(db, bruno.userId, `select id from public.${table}`), table).toHaveLength(1);
    }
    expect(await userQuery(db, ana.userId, 'select id from public.concepts where owner_id is not null')).toEqual([]);
    expect(await userQuery(db, ana.userId, 'select display_name from public.profiles')).toEqual([{ display_name: '' }]);
    await expect(rpc('agent_get_context', [ana.token])).rejects.toThrow(/invalid agent token/);
  });
});
