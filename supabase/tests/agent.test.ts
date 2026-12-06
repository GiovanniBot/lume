import type { PGlite } from '@electric-sql/pglite';
import { LIMITS, TRACKS } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createDb, createToken, createUser, userQuery, validQuestion } from './db.ts';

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
      ['agent_add_concept', [token, JSON.stringify({ slug: 'x-y', track: 'js', title: 'X' })]],
      ['agent_add_journal', [token, JSON.stringify({ kind: 'insight', text: 'x' })]],
      ['agent_update_profile', [token, 'x', null, null]],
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

const catalogSize = (track: string) => CONCEPT_CATALOG.filter((concept) => concept.track === track).length;

describe('agent_add_concept', () => {
  it('adds a personal concept in the personal chapter, after the catalog of its track, and returns its id', async () => {
    const { userId, token } = await learnerWithToken();
    const id = await rpc<string>('agent_add_concept', [
      token,
      JSON.stringify({ slug: 'closures-na-cozinha', track: 'js', title: 'Closures na cozinha', summary: 'A receita lembra.', prerequisites: ['js-closures'] }),
    ]);
    expect(id).toMatch(/^closures-na-cozinha\.[0-9a-f]{6}$/);

    const [row] = await userQuery(db, userId, 'select owner_id, track, chapter, depth, position, prerequisites from public.concepts where id = $1', [id]);
    expect(row).toEqual({
      owner_id: userId,
      track: 'js',
      chapter: 'personal',
      depth: null,
      position: catalogSize('js') + 1,
      prerequisites: ['js-closures'],
    });

    const second = await rpc<string>('agent_add_concept', [token, JSON.stringify({ slug: 'outra-ideia', track: 'js', title: 'Outra ideia' })]);
    const [next] = await userQuery(db, userId, 'select position from public.concepts where id = $1', [second]);
    expect(next).toEqual({ position: catalogSize('js') + 2 });

    const created = await rpc<string[]>('agent_create_questions', [token, JSON.stringify([{ ...validQuestion, conceptId: id }])]);
    expect(created).toHaveLength(1);
  });

  it('still accepts the legacy `area` key as the track', async () => {
    const { userId, token } = await learnerWithToken();
    const id = await rpc<string>('agent_add_concept', [token, JSON.stringify({ slug: 'antigo', area: 'git', title: 'Antigo' })]);
    const [row] = await userQuery(db, userId, 'select track, chapter, position from public.concepts where id = $1', [id]);
    expect(row).toEqual({ track: 'git', chapter: 'personal', position: catalogSize('git') + 1 });
  });

  it('refuses bad slugs, duplicates, unknown prerequisites and unknown tracks', async () => {
    const { token } = await learnerWithToken();
    const add = (concept: object) => rpc('agent_add_concept', [token, JSON.stringify({ track: 'js', title: 'X', ...concept })]);
    await expect(add({ slug: 'Com Espaço' })).rejects.toThrow(/slug must be/);
    await add({ slug: 'repetido' });
    await expect(add({ slug: 'repetido' })).rejects.toThrow(/concept already exists/);
    await expect(add({ slug: 'outro', prerequisites: ['nao-existe'] })).rejects.toThrow(/unknown prerequisite: nao-existe/);
    await expect(add({ slug: 'outro', track: 'python' })).rejects.toThrow(/concept_track_is_known/);
    await expect(add({ slug: 'outro', track: null })).rejects.toThrow(/null value in column "track"/);
  });
});

describe('agent_add_journal / agent_update_profile / agent_get_context', () => {
  it('builds the context the agent reads before teaching', async () => {
    const { userId, token } = await learnerWithToken({ display_name: 'Carla' });

    const before = await rpc<{ profile: Record<string, unknown> }>('agent_get_context', [token]);
    expect(before.profile.studyTracks).toBeNull();

    await rpc('agent_update_profile', [token, 'Aprende melhor com exemplos de cozinha.', ['culinária', 'futebol'], ['react', 'js', 'js']]);
    await rpc('agent_update_profile', [token, null, null, null]);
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
      studyTracks: ['js', 'react'],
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
    expect(concepts).toHaveLength(CONCEPT_CATALOG.length);
    expect(concepts.map((c) => c.id)).toEqual(CONCEPT_CATALOG.map((c) => c.id));
    expect([...new Set(concepts.map((c) => c.track))]).toEqual([...TRACKS]);
    const closures = CONCEPT_CATALOG.find((c) => c.id === 'js-closures')!;
    expect(concepts.find((c) => c.id === 'js-closures')).toMatchObject({
      track: 'js',
      chapter: closures.chapter,
      depth: closures.depth,
    });
    expect(concepts[0]).not.toHaveProperty('area');
    expect(concepts.find((c) => c.id === 'js-closures')).toMatchObject({ activeQuestions: 1, box: 1, wrongCount: 1, personal: false });
    expect(concepts.find((c) => c.id === 'js-scope')).toMatchObject({ activeQuestions: 0, box: null });
  });

  it('lets the learner skip choosing tracks', async () => {
    const { token } = await learnerWithToken();
    await rpc('agent_update_profile', [token, null, null, []]);
    const context = await rpc<{ profile: Record<string, unknown> }>('agent_get_context', [token]);
    expect(context.profile.studyTracks).toEqual([]);
  });

  it('accepts every track, deduped and in map order', async () => {
    const { token } = await learnerWithToken();
    await rpc('agent_update_profile', [token, null, null, [...TRACKS].reverse().concat('devops')]);
    const context = await rpc<{ profile: Record<string, unknown> }>('agent_get_context', [token]);
    expect(context.profile.studyTracks).toEqual([...TRACKS]);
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
    await expect(rpc('agent_update_profile', [token, null, Array.from({ length: 13 }, (_, i) => `t${i}`), null])).rejects.toThrow(
      /profile_interests/,
    );
    await expect(rpc('agent_update_profile', [token, null, null, ['js', 'python']])).rejects.toThrow(/profile_study_tracks_are_known/);
    await expect(rpc('agent_add_journal', [token, JSON.stringify({ kind: 'diario', text: 'x' })])).rejects.toThrow(/journal_kind/);
  });
});

describe('signed-in user, no token (the OAuth path of the remote MCP server)', () => {
  /** Calls an RPC as PostgREST does with the learner's own JWT, passing `token => null`. */
  async function rpcAsUser<T = unknown>(userId: string, fn: string, args: unknown[]): Promise<T> {
    const placeholders = ['null', ...args.map((_, i) => `$${i + 1}`)].join(', ');
    return asUser(db, userId, async (tx) => (await tx.query<{ result: T }>(`select public.${fn}(${placeholders}) as result`, args)).rows[0]!.result);
  }

  it('reads the context of the user behind the JWT', async () => {
    const ana = await learnerWithToken({ display_name: 'Ana' });
    const bruno = await createUser(db, { display_name: 'Bruno' });
    await rpc('agent_add_journal', [ana.token, JSON.stringify({ kind: 'insight', text: 'Só da Ana.' })]);

    const context = await rpcAsUser<{ profile: { displayName: string }; journal: unknown[] }>(bruno, 'agent_get_context', []);
    expect(context.profile.displayName).toBe('Bruno');
    expect(context.journal).toEqual([]);

    const own = await rpcAsUser<{ profile: { displayName: string }; journal: { text: string }[] }>(ana.userId, 'agent_get_context', []);
    expect(own.profile.displayName).toBe('Ana');
    expect(own.journal.map((entry) => entry.text)).toEqual(['Só da Ana.']);
  });

  it('writes as that user', async () => {
    const userId = await createUser(db);
    const [id] = await rpcAsUser<string[]>(userId, 'agent_create_questions', [JSON.stringify([validQuestion])]);
    const [row] = await userQuery(db, userId, 'select source from public.questions where id = $1', [id]);
    expect(row).toEqual({ source: 'agent' });
  });

  it('refuses an anonymous caller without a token', async () => {
    await expect(rpc('agent_get_context', [null])).rejects.toThrow(/^invalid agent token$/);
  });

  it('is held to the hourly limit too', async () => {
    const userId = await createUser(db);
    const batch = Array.from({ length: LIMITS.questionsCreatedPerHour + 1 }, (_, i) => ({
      ...validQuestion,
      conceptId: i < 20 ? 'js-closures' : 'js-scope',
    }));
    await expect(rpcAsUser(userId, 'agent_create_questions', [JSON.stringify(batch)])).rejects.toThrow(
      /questions\[40\] rejected: limit reached: at most 40 questions created per hour/,
    );
  });
});

describe('delete_my_data', () => {
  it('erases the learner\'s study data and keeps other learners untouched', async () => {
    const ana = await learnerWithToken({ display_name: 'Ana' });
    const bruno = await learnerWithToken();
    for (const { token } of [ana, bruno]) {
      await rpc('agent_create_questions', [token, JSON.stringify([validQuestion])]);
      await rpc('agent_add_journal', [token, JSON.stringify({ kind: 'insight', text: 'x' })]);
      await rpc('agent_add_concept', [token, JSON.stringify({ slug: 'meu', track: 'js', title: 'Meu' })]);
    }

    await rpc('agent_update_profile', [ana.token, null, null, ['js']]);

    await userQuery(db, ana.userId, 'select public.delete_my_data()');

    for (const table of ['questions', 'journal', 'agent_tokens']) {
      expect(await userQuery(db, ana.userId, `select id from public.${table}`), table).toEqual([]);
      expect(await userQuery(db, bruno.userId, `select id from public.${table}`), table).toHaveLength(1);
    }
    expect(await userQuery(db, ana.userId, 'select id from public.concepts where owner_id is not null')).toEqual([]);
    expect(await userQuery(db, ana.userId, 'select display_name, study_tracks from public.profiles')).toEqual([
      { display_name: '', study_tracks: null },
    ]);
    await expect(rpc('agent_get_context', [ana.token])).rejects.toThrow(/invalid agent token/);
  });
});
