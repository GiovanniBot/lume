import type { PGlite } from '@electric-sql/pglite';
import { LESSON_BODY_MIN, LIMITS, TEXT_LIMITS } from '@lume/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createDb, createToken, createUser, insertQuestion, userQuery, withoutTriggers } from './db.ts';

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});

const body = 'Uma closure é uma função que lembra as variáveis do lugar onde nasceu. '.repeat(4);

const validLesson = { conceptId: 'js-closures', title: 'Closures: a mochila da função', body };

const validExercise = {
  conceptId: 'js-closures',
  title: 'Contador',
  prompt: 'Escreva `makeCounter()`.',
  tests: [{ name: 'conta', code: 'expect(1).toBe(1);' }],
};

async function rpc<T = unknown>(fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
  return asAnon(db, async (tx) => (await tx.query<{ result: T }>(`select public.${fn}(${placeholders}) as result`, args)).rows[0]!.result);
}

async function learnerWithToken() {
  const userId = await createUser(db);
  return { userId, token: await createToken(db, userId) };
}

const create = (token: string, lesson: unknown) => rpc<string>('agent_create_lesson', [token, JSON.stringify(lesson)]);

describe('agent_create_lesson / agent_list_lessons / agent_retire_lesson', () => {
  it('creates a lesson and lists it back unread, with the body only for one concept', async () => {
    const { token } = await learnerWithToken();
    const id = await create(token, validLesson);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);

    const one = await rpc<Record<string, unknown>[]>('agent_list_lessons', [token, 'js-closures']);
    expect(one).toEqual([
      expect.objectContaining({
        id,
        conceptId: 'js-closures',
        title: validLesson.title,
        body: body.trim(),
        bodyLength: body.trim().length,
        reason: 'path',
        readAt: null,
      }),
    ]);
    const all = await rpc<Record<string, unknown>[]>('agent_list_lessons', [token, null]);
    expect(all).toEqual([expect.objectContaining({ id, body: null, bodyLength: body.trim().length })]);
    expect(await rpc('agent_list_lessons', [token, 'js-loops'])).toEqual([]);
  });

  it('keeps one active lesson per concept: a new one retires the old', async () => {
    const { userId, token } = await learnerWithToken();
    const first = await create(token, validLesson);
    await create(token, { ...validLesson, conceptId: 'js-functions' });
    const second = await create(token, { ...validLesson, title: 'Closures, de novo' });

    const listed = await rpc<{ id: string; title: string }[]>('agent_list_lessons', [token, 'js-closures']);
    expect(listed.map((lesson) => lesson.id)).toEqual([second]);
    const rows = await userQuery<{ id: string; retired: boolean }>(
      db,
      userId,
      `select id, retired_at is not null as retired from public.lessons where concept_id = 'js-closures' order by created_at, retired_at nulls last`,
    );
    expect(rows).toEqual([
      { id: first, retired: true },
      { id: second, retired: false },
    ]);
    expect(await rpc<unknown[]>('agent_list_lessons', [token, null])).toHaveLength(2);
  });

  it('keeps why the lesson was written: the path by default, or a reinforcement', async () => {
    const { token } = await learnerWithToken();
    await create(token, { ...validLesson, reason: 'reinforcement' });
    expect(await rpc('agent_list_lessons', [token, null])).toEqual([expect.objectContaining({ reason: 'reinforcement' })]);
    await expect(create(token, { ...validLesson, reason: 'outro' })).rejects.toThrow(/lesson_reason_is_known/);
  });

  it('refuses unknown fields, invalid text and unknown concepts', async () => {
    const { userId, token } = await learnerWithToken();
    await expect(create(token, { ...validLesson, solution: 'x' })).rejects.toThrow(/unknown lesson field: solution/);
    await expect(create(token, { ...validLesson, conceptId: 'nao-existe' })).rejects.toThrow(/unknown concept: nao-existe/);
    await expect(create(token, { ...validLesson, title: ' ' })).rejects.toThrow(/null value in column "title"/);
    await expect(create(token, [validLesson])).rejects.toThrow(/lesson must be an object/);
    expect(await userQuery(db, userId, 'select id from public.lessons')).toEqual([]);
  });

  it('retires only the learner\'s own active lessons', async () => {
    const ana = await learnerWithToken();
    const bruno = await learnerWithToken();
    const id = await create(ana.token, validLesson);
    await expect(rpc('agent_retire_lesson', [bruno.token, id])).rejects.toThrow(/lesson not found/);
    await rpc('agent_retire_lesson', [ana.token, id]);
    await expect(rpc('agent_retire_lesson', [ana.token, id])).rejects.toThrow(/lesson not found/);
    expect(await rpc('agent_list_lessons', [ana.token, null])).toEqual([]);
  });

  it('rejects a revoked token', async () => {
    const { userId, token } = await learnerWithToken();
    await userQuery(db, userId, 'update public.agent_tokens set revoked_at = now()');
    for (const [fn, args] of [
      ['agent_list_lessons', [token, null]],
      ['agent_create_lesson', [token, JSON.stringify(validLesson)]],
      ['agent_retire_lesson', [token, '00000000-0000-0000-0000-000000000000']],
    ] as const) {
      await expect(rpc(fn, [...args]), fn).rejects.toThrow(/invalid agent token/);
    }
  });

  it('works on the OAuth path (the learner\'s JWT, null token)', async () => {
    const userId = await createUser(db);
    const id = await asUser(db, userId, async (tx) =>
      (await tx.query<{ result: string }>('select public.agent_create_lesson(null, $1) as result', [JSON.stringify(validLesson)])).rows[0]!.result,
    );
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('the learner and their lessons', () => {
  it('the learner marks a lesson read (server time, first reading kept) and changes nothing else', async () => {
    const { userId, token } = await learnerWithToken();
    const id = await create(token, validLesson);
    await userQuery(db, userId, `update public.lessons set read_at = '2000-01-01T00:00:00Z' where id = $1`, [id]);
    const [read] = await userQuery<{ recent: boolean }>(db, userId, `select read_at > now() - interval '1 minute' as recent from public.lessons where id = $1`, [id]);
    expect(read).toEqual({ recent: true });
    await userQuery(db, userId, `update public.lessons set read_at = null where id = $1`, [id]);
    const [still] = await userQuery<{ read: boolean }>(db, userId, 'select read_at is not null as read from public.lessons where id = $1', [id]);
    expect(still).toEqual({ read: true });

    await expect(userQuery(db, userId, `update public.lessons set title = 'Outro' where id = $1`, [id])).rejects.toThrow(/permission denied/);
    await expect(userQuery(db, userId, `update public.lessons set body = $2 where id = $1`, [id, body])).rejects.toThrow(/permission denied/);
    await expect(userQuery(db, userId, `update public.lessons set retired_at = now() where id = $1`, [id])).rejects.toThrow(/permission denied/);
    await expect(userQuery(db, userId, `update public.lessons set reason = 'reinforcement' where id = $1`, [id])).rejects.toThrow(/permission denied/);
    await expect(
      userQuery(db, userId, `insert into public.lessons (concept_id, title, body) values ('js-closures', 'x', $1)`, [body]),
    ).rejects.toThrow(/permission denied/);
    await expect(userQuery(db, userId, `delete from public.lessons where id = $1`, [id])).rejects.toThrow(/permission denied/);
  });

  it('a new lesson starts unread and active, whatever the writer sends', async () => {
    const userId = await createUser(db);
    const { rows } = await db.query<{ read: boolean; retired: boolean }>(
      `insert into public.lessons (user_id, concept_id, title, body, read_at, retired_at)
       values ($1, 'js-functions', 'x', $2, now(), now()) returning read_at is not null as read, retired_at is not null as retired`,
      [userId, body],
    );
    expect(rows[0]).toEqual({ read: false, retired: false });
  });

  it('other learners and anonymous callers see nothing', async () => {
    const ana = await learnerWithToken();
    const bruno = await createUser(db);
    const id = await create(ana.token, validLesson);
    expect(await userQuery(db, bruno, 'select id from public.lessons')).toEqual([]);
    await userQuery(db, bruno, `update public.lessons set read_at = now() where id = $1`, [id]);
    const [row] = await userQuery<{ read: boolean }>(db, ana.userId, 'select read_at is not null as read from public.lessons where id = $1', [id]);
    expect(row!.read).toBe(false);
    await expect(asAnon(db, (tx) => tx.query('select id from public.lessons'))).rejects.toThrow(/permission denied/);
  });
});

describe('limits', () => {
  it(`takes a title up to ${TEXT_LIMITS.lessonTitle} characters and a body of ${LESSON_BODY_MIN} to ${TEXT_LIMITS.lessonBody}`, async () => {
    const { token } = await learnerWithToken();
    await expect(create(token, { ...validLesson, title: '🔥'.repeat(TEXT_LIMITS.lessonTitle) })).resolves.toBeTruthy();
    await expect(create(token, { ...validLesson, title: 'x'.repeat(TEXT_LIMITS.lessonTitle + 1) })).rejects.toThrow(/lesson_title_1_to_120_chars/);
    await expect(create(token, { ...validLesson, body: '🔥'.repeat(TEXT_LIMITS.lessonBody) })).resolves.toBeTruthy();
    await expect(create(token, { ...validLesson, body: 'x'.repeat(TEXT_LIMITS.lessonBody + 1) })).rejects.toThrow(/lesson_body_200_to_6000_chars/);
    await expect(create(token, { ...validLesson, body: 'x'.repeat(LESSON_BODY_MIN) })).resolves.toBeTruthy();
    await expect(create(token, { ...validLesson, body: `  ${'x'.repeat(LESSON_BODY_MIN - 1)}  ` })).rejects.toThrow(/lesson_body_200_to_6000_chars/);
  });

  it(`allows ${LIMITS.activeLessonsPerUser} active lessons per learner; replacing one still works at the limit`, async () => {
    const { userId, token } = await learnerWithToken();
    const concepts = (await db.query<{ id: string }>(`select id from public.concepts where owner_id is null order by id limit $1`, [LIMITS.activeLessonsPerUser])).rows.map(
      (row) => row.id,
    );
    await withoutTriggers(
      db,
      `insert into public.lessons (user_id, concept_id, title, body) select $1, unnest($2::text[]), 'l', $3`,
      [userId, concepts, body],
    );
    const fresh = (await db.query<{ id: string }>(`select id from public.concepts where owner_id is null and not (id = any($1)) limit 1`, [concepts])).rows[0]!.id;
    await expect(create(token, { ...validLesson, conceptId: fresh })).rejects.toThrow(/at most 300 active lessons/);
    await expect(create(token, { ...validLesson, conceptId: concepts[0] })).resolves.toBeTruthy();
  });

  it(`allows ${LIMITS.lessonsCreatedPerDay} new lessons per day, even if some replaced others`, async () => {
    const { token } = await learnerWithToken();
    for (let i = 0; i < LIMITS.lessonsCreatedPerDay; i++) await create(token, { ...validLesson, title: `Lição ${i}` });
    await expect(create(token, validLesson)).rejects.toThrow(/at most 30 lessons created per day/);
  });

  it(`keeps only the latest ${LIMITS.retiredLessonsKept} retired lessons`, async () => {
    const { userId, token } = await learnerWithToken();
    await withoutTriggers(
      db,
      `insert into public.lessons (user_id, concept_id, title, body, retired_at)
       select $1, 'js-scope', 'l' || g, $2, now() - interval '1 day' from generate_series(1, $3) as g`,
      [userId, body, LIMITS.retiredLessonsKept],
    );
    const id = await create(token, validLesson);
    await rpc('agent_retire_lesson', [token, id]);
    const count = await userQuery<{ n: number }>(db, userId, 'select count(*)::int as n from public.lessons where retired_at is not null');
    expect(count[0]!.n).toBe(LIMITS.retiredLessonsKept);
    expect(await userQuery(db, userId, 'select id from public.lessons where id = $1', [id])).toHaveLength(1);
  });
});

describe('agent_get_context and delete_my_data', () => {
  it('summarises the path per concept, each placed by its lesson (else its first exercise)', async () => {
    const { userId, token } = await learnerWithToken();
    await create(token, { ...validLesson, conceptId: 'js-functions' });
    const [solved] = await rpc<string[]>('agent_create_exercises', [token, JSON.stringify([{ ...validExercise, conceptId: 'js-functions' }])]);
    await rpc('agent_create_exercises', [token, JSON.stringify([validExercise])]);
    await rpc('agent_create_exercises', [token, JSON.stringify([{ ...validExercise, conceptId: 'js-loops' }])]);
    const closures = await create(token, validLesson);
    await userQuery(db, userId, `update public.exercises set passed_at = now(), attempts = 1 where id = $1`, [solved]);
    await userQuery(db, userId, `update public.lessons set read_at = now() where id = $1`, [closures]);

    const context = await rpc<{ path: unknown[] }>('agent_get_context', [token]);
    // js-closures got its exercise before js-loops, but its lesson after: the lesson places it.
    expect(context.path).toEqual([
      { conceptId: 'js-functions', hasLesson: true, lessonRead: false, exercises: 1, exercisesSolved: 1, placedAt: expect.any(String) },
      { conceptId: 'js-loops', hasLesson: false, lessonRead: false, exercises: 1, exercisesSolved: 0, placedAt: expect.any(String) },
      { conceptId: 'js-closures', hasLesson: true, lessonRead: true, exercises: 1, exercisesSolved: 0, placedAt: expect.any(String) },
    ]);
    const empty = await learnerWithToken();
    expect((await rpc<{ path: unknown[] }>('agent_get_context', [empty.token])).path).toEqual([]);
  });

  it('lists the concepts to reinforce: 2+ errors in 14 days or a wrong latest answer, most errors first', async () => {
    const { userId, token } = await learnerWithToken();
    const question = (conceptId: string) => insertQuestion(db, userId, { concept_id: conceptId, prompt: `Sobre ${conceptId}?` });
    const answer = (questionId: string, conceptId: string, correct: boolean, chosen: string, daysAgo: number) =>
      withoutTriggers(
        db,
        `insert into public.answers (user_id, question_id, concept_id, correct, chosen_answer, answered_at)
         values ($1, $2, $3, $4, $5, now() - $6 * interval '1 day')`,
        [userId, questionId, conceptId, correct, chosen, daysAgo],
      );
    const closures = await question('js-closures');
    const scope = await question('js-scope');
    const loops = await question('js-loops');
    const functions = await question('js-functions');
    // js-closures: 3 errors in the window, then right; the lesson came before the latest error.
    await create(token, { ...validLesson, reason: 'path' });
    await withoutTriggers(db, `update public.lessons set created_at = now() - interval '5 days' where user_id = $1`, [userId]);
    await answer(closures, 'js-closures', false, 'undefined', 4);
    await answer(closures, 'js-closures', false, 'undefined', 3);
    await answer(closures, 'js-closures', false, 'ReferenceError', 2);
    await answer(closures, 'js-closures', true, 'certa', 1);
    await rpc('agent_create_exercises', [token, JSON.stringify([validExercise])]);
    // js-scope: a single error long ago, but it is the latest answer.
    await answer(scope, 'js-scope', false, 'null', 30);
    // js-loops: one recent error, then right: nothing to reinforce.
    await answer(loops, 'js-loops', false, 'e1', 1);
    await answer(loops, 'js-loops', true, 'certa', 0);
    // js-functions: 2 old errors outside the window, then right.
    await answer(functions, 'js-functions', false, 'e1', 20);
    await answer(functions, 'js-functions', false, 'e1', 19);
    await answer(functions, 'js-functions', true, 'certa', 18);

    const context = await rpc<{ reinforcement: Record<string, unknown>[] }>('agent_get_context', [token]);
    expect(context.reinforcement).toEqual([
      {
        conceptId: 'js-closures',
        wrongCount: 3,
        dontKnowCount: 0,
        lastWrongAt: expect.any(String),
        topWrongAnswers: ['undefined', 'ReferenceError'],
        lessonCreatedAt: expect.any(String),
        lessonReason: 'path',
        openExercises: 1,
      },
      {
        conceptId: 'js-scope',
        wrongCount: 0,
        dontKnowCount: 0,
        lastWrongAt: expect.any(String),
        topWrongAnswers: ['null'],
        lessonCreatedAt: null,
        lessonReason: null,
        openExercises: 0,
      },
    ]);
    const [first] = context.reinforcement;
    expect(Date.parse(first!.lessonCreatedAt as string)).toBeLessThan(Date.parse(first!.lastWrongAt as string));
  });

  it('caps the reinforcement list at 8 concepts', async () => {
    const { userId, token } = await learnerWithToken();
    const concepts = (await db.query<{ id: string }>(`select id from public.concepts where owner_id is null order by id limit 10`)).rows.map((row) => row.id);
    for (const conceptId of concepts) {
      const questionId = await insertQuestion(db, userId, { concept_id: conceptId });
      await userQuery(db, userId, `insert into public.answers (question_id, correct, chosen_answer) values ($1, false, 'e1')`, [questionId]);
    }
    expect((await rpc<{ reinforcement: unknown[] }>('agent_get_context', [token])).reinforcement).toHaveLength(8);
  });

  it('delete_my_data erases the learner\'s lessons only', async () => {
    const ana = await learnerWithToken();
    const bruno = await learnerWithToken();
    await create(ana.token, validLesson);
    await create(bruno.token, validLesson);
    await userQuery(db, ana.userId, 'select public.delete_my_data()');
    expect(await userQuery(db, ana.userId, 'select id from public.lessons')).toEqual([]);
    expect(await userQuery(db, bruno.userId, 'select id from public.lessons')).toHaveLength(1);
  });
});
