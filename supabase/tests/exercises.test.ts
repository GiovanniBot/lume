import type { PGlite } from '@electric-sql/pglite';
import { COUNT_LIMITS, LIMITS, TEXT_LIMITS } from '@lume/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createDb, createToken, createUser, userQuery, withoutTriggers } from './db.ts';

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});

const validExercise = {
  conceptId: 'js-functions',
  title: 'Soma de dois números',
  prompt: 'Escreva `soma(a, b)`, que devolve a soma de dois números.',
  starterCode: 'function soma(a, b) {\n  // seu código aqui\n}\n',
  tests: [
    { name: 'soma dois positivos', code: 'expect(soma(2, 3)).toBe(5);' },
    { name: 'soma com negativo', code: 'expect(soma(-1, 1)).toBe(0);' },
  ],
  hints: ['O operador + soma números.'],
};

async function rpc<T = unknown>(fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
  return asAnon(db, async (tx) => (await tx.query<{ result: T }>(`select public.${fn}(${placeholders}) as result`, args)).rows[0]!.result);
}

async function learnerWithToken() {
  const userId = await createUser(db);
  return { userId, token: await createToken(db, userId) };
}

const create = (token: string, exercises: unknown[]) => rpc<string[]>('agent_create_exercises', [token, JSON.stringify(exercises)]);

describe('agent_create_exercises / agent_list_exercises / agent_retire_exercise', () => {
  it('creates exercises and lists them back with empty progress', async () => {
    const { token } = await learnerWithToken();
    const [id] = await create(token, [validExercise]);
    expect(id).toMatch(/^[0-9a-f-]{36}$/);

    const listed = await rpc<Record<string, unknown>[]>('agent_list_exercises', [token, 'js-functions']);
    expect(listed).toEqual([
      expect.objectContaining({
        id,
        ...validExercise,
        language: 'javascript',
        code: null,
        attempts: 0,
        passedAt: null,
        lastPassed: null,
        lastTotal: null,
      }),
    ]);
    expect(await rpc('agent_list_exercises', [token, 'js-loops'])).toEqual([]);
    expect(await rpc<unknown[]>('agent_list_exercises', [token, null])).toHaveLength(1);
  });

  it('refuses a solution or any other unknown field, naming it', async () => {
    const { token } = await learnerWithToken();
    await expect(create(token, [{ ...validExercise, solution: 'return a + b' }])).rejects.toThrow(/exercises\[0\] rejected: unknown field: solution/);
    await expect(
      create(token, [{ ...validExercise, tests: [{ name: 'x', code: 'expect(1).toBe(1)', expected: 1 }] }]),
    ).rejects.toThrow(/exercise_tests_1_to_20_valid/);
  });

  it('rejects the whole batch when one exercise is invalid, naming its index', async () => {
    const { userId, token } = await learnerWithToken();
    await expect(create(token, [validExercise, { ...validExercise, tests: [] }])).rejects.toThrow(/exercises\[1\] rejected: .*exercise_tests/);
    expect(await userQuery(db, userId, 'select id from public.exercises')).toEqual([]);
    await expect(create(token, [{ ...validExercise, conceptId: 'nao-existe' }])).rejects.toThrow(/unknown concept: nao-existe/);
    await expect(create(token, [{ ...validExercise, language: 'python' }])).rejects.toThrow(/exercise_language_is_known/);
    await expect(create(token, [])).rejects.toThrow(/non-empty array/);
  });

  it('retires only the learner\'s own active exercises', async () => {
    const ana = await learnerWithToken();
    const bruno = await learnerWithToken();
    const [id] = await create(ana.token, [validExercise]);
    await expect(rpc('agent_retire_exercise', [bruno.token, id])).rejects.toThrow(/exercise not found/);
    await rpc('agent_retire_exercise', [ana.token, id]);
    await expect(rpc('agent_retire_exercise', [ana.token, id])).rejects.toThrow(/exercise not found/);
    expect(await rpc('agent_list_exercises', [ana.token, null])).toEqual([]);
  });

  it('rejects a revoked token', async () => {
    const { userId, token } = await learnerWithToken();
    await userQuery(db, userId, 'update public.agent_tokens set revoked_at = now()');
    for (const [fn, args] of [
      ['agent_list_exercises', [token, null]],
      ['agent_create_exercises', [token, JSON.stringify([validExercise])]],
      ['agent_retire_exercise', [token, '00000000-0000-0000-0000-000000000000']],
    ] as const) {
      await expect(rpc(fn, [...args]), fn).rejects.toThrow(/invalid agent token/);
    }
  });

  it('works on the OAuth path (the learner\'s JWT, null token)', async () => {
    const userId = await createUser(db);
    const ids = await asUser(db, userId, async (tx) =>
      (await tx.query<{ result: string[] }>('select public.agent_create_exercises(null, $1) as result', [JSON.stringify([validExercise])])).rows[0]!.result,
    );
    expect(ids).toHaveLength(1);
  });
});

describe('the learner\'s progress', () => {
  it('the learner saves code and runs; the exercise itself stays as the agent wrote it', async () => {
    const { userId, token } = await learnerWithToken();
    const [id] = await create(token, [validExercise]);
    await userQuery(
      db,
      userId,
      `update public.exercises set code = 'function soma(a, b) { return a + b; }', attempts = 2, last_run_at = now(),
       last_passed = 2, last_total = 2, passed_at = now() where id = $1`,
      [id],
    );
    // Content columns are not the learner's to change.
    await expect(userQuery(db, userId, `update public.exercises set title = 'Outro' where id = $1`, [id])).rejects.toThrow(/permission denied/);
    await expect(userQuery(db, userId, `update public.exercises set retired_at = now() where id = $1`, [id])).rejects.toThrow(/permission denied/);
    await expect(
      userQuery(db, userId, `insert into public.exercises (concept_id, title, prompt, tests) values ('js-functions', 'x', 'y', '[]')`),
    ).rejects.toThrow(/permission denied/);

    // The first pass stays, attempts never go down.
    await userQuery(db, userId, `update public.exercises set passed_at = null, attempts = 0 where id = $1`, [id]);
    const [row] = await userQuery<{ passed: boolean; attempts: number }>(
      db,
      userId,
      'select passed_at is not null as passed, attempts from public.exercises where id = $1',
      [id],
    );
    expect(row).toEqual({ passed: true, attempts: 2 });

    await expect(userQuery(db, userId, `update public.exercises set last_passed = 3, last_total = 2 where id = $1`, [id])).rejects.toThrow(
      /exercise_last_run_counts/,
    );
    await expect(
      userQuery(db, userId, `update public.exercises set code = $2 where id = $1`, [id, 'x'.repeat(TEXT_LIMITS.exerciseCode + 1)]),
    ).rejects.toThrow(/exercise_code_max_20000_chars/);
  });

  it('a new exercise starts without progress, whatever the writer sends', async () => {
    const userId = await createUser(db);
    // Straight into the table (as the service role would), triggers on.
    const { rows } = await db.query<{ attempts: number; passed: boolean }>(
      `insert into public.exercises (user_id, concept_id, title, prompt, tests, attempts, passed_at)
       values ($1, 'js-functions', 'x', 'y', $2, 5, now()) returning attempts, passed_at is not null as passed`,
      [userId, JSON.stringify(validExercise.tests)],
    );
    expect(rows[0]).toEqual({ attempts: 0, passed: false });
  });

  it('other learners and anonymous callers see nothing', async () => {
    const ana = await learnerWithToken();
    const bruno = await createUser(db);
    const [id] = await create(ana.token, [validExercise]);
    expect(await userQuery(db, bruno, 'select id from public.exercises')).toEqual([]);
    await userQuery(db, bruno, `update public.exercises set attempts = 9 where id = $1`, [id]);
    const [row] = await userQuery<{ attempts: number }>(db, ana.userId, 'select attempts from public.exercises where id = $1', [id]);
    expect(row!.attempts).toBe(0);
    await expect(asAnon(db, (tx) => tx.query('select id from public.exercises'))).rejects.toThrow(/permission denied/);
  });
});

describe('limits', () => {
  const tests = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `t${i}`, code: 'expect(1).toBe(1);' }));

  it.each([
    ['title', TEXT_LIMITS.exerciseTitle, 'exercise_title'],
    ['prompt', TEXT_LIMITS.exercisePrompt, 'exercise_prompt'],
    ['starterCode', TEXT_LIMITS.starterCode, 'exercise_starter_code'],
  ] as const)('%s takes up to %i characters', async (field, max, constraint) => {
    const { token } = await learnerWithToken();
    await expect(create(token, [{ ...validExercise, [field]: '🔥'.repeat(max) }])).resolves.toHaveLength(1);
    await expect(create(token, [{ ...validExercise, [field]: 'x'.repeat(max + 1) }])).rejects.toThrow(new RegExp(constraint));
  });

  it(`needs ${COUNT_LIMITS.exerciseTestsMin}–${COUNT_LIMITS.exerciseTestsMax} tests and at most ${COUNT_LIMITS.exerciseHintsMax} hints, each within its length`, async () => {
    const { token } = await learnerWithToken();
    await expect(create(token, [{ ...validExercise, tests: tests(COUNT_LIMITS.exerciseTestsMax) }])).resolves.toHaveLength(1);
    await expect(create(token, [{ ...validExercise, tests: tests(COUNT_LIMITS.exerciseTestsMax + 1) }])).rejects.toThrow(/exercise_tests/);
    await expect(create(token, [{ ...validExercise, tests: 'expect(1)' }])).rejects.toThrow(/exercise_tests/);
    await expect(create(token, [{ ...validExercise, tests: [{ name: ' ', code: 'x' }] }])).rejects.toThrow(/exercise_tests/);
    await expect(
      create(token, [{ ...validExercise, tests: [{ name: 'x'.repeat(TEXT_LIMITS.exerciseTestName + 1), code: 'x' }] }]),
    ).rejects.toThrow(/exercise_tests/);
    await expect(
      create(token, [{ ...validExercise, tests: [{ name: 'x', code: 'x'.repeat(TEXT_LIMITS.exerciseTestCode + 1) }] }]),
    ).rejects.toThrow(/exercise_tests/);
    await expect(create(token, [{ ...validExercise, hints: ['a', 'b', 'c', 'd'] }])).rejects.toThrow(/exercise_hints/);
    await expect(create(token, [{ ...validExercise, hints: ['x'.repeat(TEXT_LIMITS.exerciseHint + 1)] }])).rejects.toThrow(/exercise_hints/);
  });

  it(`allows ${LIMITS.activeExercisesPerConcept} active exercises per concept; retiring frees a slot`, async () => {
    const { token } = await learnerWithToken();
    const ids = await create(token, Array.from({ length: LIMITS.activeExercisesPerConcept }, () => validExercise));
    await expect(create(token, [validExercise])).rejects.toThrow(/limit reached: at most 10 active exercises per concept \(js-functions\)/);
    await rpc('agent_retire_exercise', [token, ids[0]]);
    await expect(create(token, [validExercise])).resolves.toHaveLength(1);
  });

  it(`allows ${LIMITS.activeExercisesPerUser} active exercises per learner`, async () => {
    const { userId, token } = await learnerWithToken();
    const concepts = (await db.query<{ id: string }>(`select id from public.concepts where owner_id is null order by id limit 40`)).rows.map(
      (row) => row.id,
    );
    await withoutTriggers(
      db,
      `insert into public.exercises (user_id, concept_id, title, prompt, tests)
       select $1, ($2::text[])[(g - 1) / 10 + 1], 'e' || g, 'p', $3 from generate_series(1, $4) as g`,
      [userId, concepts, JSON.stringify(validExercise.tests), LIMITS.activeExercisesPerUser],
    );
    await expect(create(token, [{ ...validExercise, conceptId: 'js-loops' }])).rejects.toThrow(/at most 300 active exercises/);
  });

  it(`allows ${LIMITS.exercisesCreatedPerDay} new exercises per day, even if some are retired`, async () => {
    const { token } = await learnerWithToken();
    const concepts = ['js-functions', 'js-loops', 'js-scope', 'js-closures'];
    for (let i = 0; i < LIMITS.exercisesCreatedPerDay; i++) {
      const [id] = await create(token, [{ ...validExercise, conceptId: concepts[i % concepts.length] }]);
      if (i % 2 === 0) await rpc('agent_retire_exercise', [token, id]);
    }
    await expect(create(token, [validExercise])).rejects.toThrow(/at most 30 exercises created per day/);
  });

  it(`keeps only the latest ${LIMITS.retiredExercisesKept} retired exercises`, async () => {
    const { userId, token } = await learnerWithToken();
    await withoutTriggers(
      db,
      `insert into public.exercises (user_id, concept_id, title, prompt, tests, retired_at)
       select $1, 'js-scope', 'e' || g, 'p', $2, now() - interval '1 day' from generate_series(1, $3) as g`,
      [userId, JSON.stringify(validExercise.tests), LIMITS.retiredExercisesKept],
    );
    const [id] = await create(token, [validExercise]);
    await rpc('agent_retire_exercise', [token, id]);
    const count = await userQuery<{ n: number }>(db, userId, 'select count(*)::int as n from public.exercises where retired_at is not null');
    expect(count[0]!.n).toBe(LIMITS.retiredExercisesKept);
    expect(await userQuery(db, userId, 'select id from public.exercises where id = $1', [id])).toHaveLength(1);
  });
});

describe('agent_get_context and delete_my_data', () => {
  it('summarises exercises per concept', async () => {
    const { userId, token } = await learnerWithToken();
    const [a, b] = await create(token, [validExercise, validExercise, validExercise, { ...validExercise, conceptId: 'js-loops' }]);
    await userQuery(
      db,
      userId,
      `update public.exercises set attempts = 1, last_run_at = now() - interval '1 hour', last_passed = 2, last_total = 2, passed_at = now() where id = $1`,
      [a],
    );
    await userQuery(db, userId, `update public.exercises set attempts = 3, last_run_at = now(), last_passed = 1, last_total = 2 where id = $1`, [b]);

    const context = await rpc<{ exercises: unknown[]; limits: unknown }>('agent_get_context', [token]);
    expect(context.exercises).toEqual([
      expect.objectContaining({ conceptId: 'js-functions', total: 3, solved: 1, attempted: 1, notStarted: 1, lastPassed: 1, lastTotal: 2 }),
      expect.objectContaining({ conceptId: 'js-loops', total: 1, solved: 0, attempted: 0, notStarted: 1, lastPassed: null, lastTotal: null }),
    ]);
    expect(context.limits).toEqual(LIMITS);
  });

  it('delete_my_data erases the learner\'s exercises only', async () => {
    const ana = await learnerWithToken();
    const bruno = await learnerWithToken();
    await create(ana.token, [validExercise]);
    await create(bruno.token, [validExercise]);
    await userQuery(db, ana.userId, 'select public.delete_my_data()');
    expect(await userQuery(db, ana.userId, 'select id from public.exercises')).toEqual([]);
    expect(await userQuery(db, bruno.userId, 'select id from public.exercises')).toHaveLength(1);
  });
});
