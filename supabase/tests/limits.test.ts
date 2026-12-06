import type { PGlite } from '@electric-sql/pglite';
import { COUNT_LIMITS, LIMITS, TEXT_LIMITS } from '@lume/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, createToken, createUser, insertQuestion, userQuery, withoutTriggers } from './db.ts';

let db: PGlite;
let conceptIds: string[];

beforeAll(async () => {
  db = await createDb();
  conceptIds = (await db.query<{ id: string }>('select id from public.concepts where owner_id is null order by id')).rows.map(
    (row) => row.id,
  );
});

const count = async (sql: string, params: unknown[] = []) =>
  (await db.query<{ n: number }>(sql, params)).rows[0]!.n;

/** Seeds `n` active questions for the user, spread over concepts at most `perConcept` per concept. */
async function seedQuestions(userId: string, n: number, perConcept: number = LIMITS.activeQuestionsPerConcept) {
  await withoutTriggers(
    db,
    `insert into public.questions (user_id, concept_id, prompt, correct_answer, wrong_answers, explanation)
     select $1, ($2::text[])[(g - 1) / $3 + 1], 'p' || g, 'c', '{a,b,d,e}', 'x' from generate_series(1, $4) as g`,
    [userId, conceptIds, perConcept, n],
  );
}

describe('questions', () => {
  it(`allows ${LIMITS.activeQuestionsPerConcept} active questions per concept`, async () => {
    const user = await createUser(db);
    await seedQuestions(user, LIMITS.activeQuestionsPerConcept - 1);
    const last = await insertQuestion(db, user, { concept_id: conceptIds[0] });
    await expect(insertQuestion(db, user, { concept_id: conceptIds[0] })).rejects.toThrow(/20 active questions per concept/);

    // Retiring one frees a slot; bringing it back while full is refused.
    await userQuery(db, user, 'update public.questions set retired_at = now() where id = $1', [last]);
    const replacement = await insertQuestion(db, user, { concept_id: conceptIds[0] });
    expect(replacement).toBeTruthy();
    await expect(userQuery(db, user, 'update public.questions set retired_at = null where id = $1', [last])).rejects.toThrow(
      /active questions per concept/,
    );
  });

  it(`allows ${LIMITS.activeQuestionsPerUser} active questions per learner`, async () => {
    const user = await createUser(db);
    await seedQuestions(user, LIMITS.activeQuestionsPerUser - 1, 10);
    const freeConcept = conceptIds.at(-1)!;
    await insertQuestion(db, user, { concept_id: freeConcept });
    await expect(insertQuestion(db, user, { concept_id: freeConcept })).rejects.toThrow(/600 active questions/);
  });

  it(`allows ${LIMITS.questionsCreatedPerHour} new questions per hour, even if some are retired`, async () => {
    const user = await createUser(db);
    for (let i = 0; i < LIMITS.questionsCreatedPerHour; i++) {
      const id = await insertQuestion(db, user, { concept_id: conceptIds[i % 10] });
      if (i % 2 === 0) await userQuery(db, user, 'update public.questions set retired_at = now() where id = $1', [id]);
    }
    await expect(insertQuestion(db, user, { concept_id: conceptIds[20] })).rejects.toThrow(/40 questions created per hour/);

    // The next clock hour starts a new window.
    await db.query(`update private.rate_limits set window_start = window_start - interval '1 hour' where user_id = $1`, [user]);
    await expect(insertQuestion(db, user, { concept_id: conceptIds[20] })).resolves.toBeTruthy();
  });

  it('a refused insert does not use up the hourly allowance', async () => {
    const user = await createUser(db);
    await expect(insertQuestion(db, user, { concept_id: 'nao-existe' })).rejects.toThrow();
    expect(await count(`select coalesce(sum(count), 0)::int as n from private.rate_limits where user_id = $1`, [user])).toBe(0);
  });

  it(`keeps only the latest ${LIMITS.retiredQuestionsKept} retired questions`, async () => {
    const user = await createUser(db);
    await seedQuestions(user, LIMITS.retiredQuestionsKept, 10);
    await db.query(
      `update public.questions set retired_at = now() - interval '1 day' + (random() * interval '1 hour') where user_id = $1`,
      [user],
    );
    const id = await insertQuestion(db, user, { concept_id: conceptIds[70] });
    await userQuery(db, user, 'update public.questions set retired_at = now() where id = $1', [id]);
    expect(await count('select count(*)::int as n from public.questions where user_id = $1 and retired_at is not null', [user])).toBe(
      LIMITS.retiredQuestionsKept,
    );
    expect(await count('select count(*)::int as n from public.questions where id = $1', [id])).toBe(1);
  });
});

describe('question content', () => {
  let user: string;
  beforeAll(async () => {
    user = await createUser(db);
  });

  const insert = (fields: Partial<Record<'prompt' | 'code' | 'correct_answer' | 'explanation', string>> & { wrong?: string[] }) =>
    userQuery(
      db,
      user,
      `insert into public.questions (concept_id, prompt, code, correct_answer, wrong_answers, explanation)
       values ('js-scope', $1, $2, $3, $4, $5) returning id`,
      [
        fields.prompt ?? 'Pergunta?',
        fields.code ?? null,
        fields.correct_answer ?? 'certa',
        fields.wrong ?? ['a', 'b', 'd', 'e'],
        fields.explanation ?? 'Porque.',
      ],
    );

  it.each([
    ['prompt', TEXT_LIMITS.prompt],
    ['code', TEXT_LIMITS.code],
    ['correct_answer', TEXT_LIMITS.answer],
    ['explanation', TEXT_LIMITS.explanation],
  ] as const)('%s takes up to %i characters', async (field, max) => {
    await expect(insert({ [field]: '🔥'.repeat(max) })).resolves.toHaveLength(1);
    await expect(insert({ [field]: 'x'.repeat(max + 1) })).rejects.toThrow(new RegExp(`question_${field}`));
  });

  it('refuses blank required text', async () => {
    await expect(insert({ prompt: '   ' })).rejects.toThrow(/question_prompt/);
  });

  it(`needs ${COUNT_LIMITS.wrongAnswersMin} to ${COUNT_LIMITS.wrongAnswersMax} wrong answers of at most ${TEXT_LIMITS.answer} characters`, async () => {
    const wrong = (n: number) => Array.from({ length: n }, (_, i) => `errada ${i}`);
    await expect(insert({ wrong: wrong(COUNT_LIMITS.wrongAnswersMin - 1) })).rejects.toThrow(/question_wrong_answers/);
    await expect(insert({ wrong: wrong(COUNT_LIMITS.wrongAnswersMax) })).resolves.toHaveLength(1);
    await expect(insert({ wrong: wrong(COUNT_LIMITS.wrongAnswersMax + 1) })).rejects.toThrow(/question_wrong_answers/);
    await expect(insert({ wrong: ['a', 'b', 'd', 'x'.repeat(TEXT_LIMITS.answer + 1)] })).rejects.toThrow(/question_wrong_answers/);
    await expect(insert({ wrong: ['a', 'b', 'd', ' '] })).rejects.toThrow(/question_wrong_answers/);
  });

  it('needs wrong answers distinct from each other and from the correct one', async () => {
    await expect(insert({ wrong: ['a', 'b', 'd', ' A '] })).rejects.toThrow(/question_options_distinct/);
    await expect(insert({ correct_answer: 'Certa', wrong: ['a', 'b', 'd', 'certa'] })).rejects.toThrow(/question_options_distinct/);
  });

  it('refuses unknown concepts', async () => {
    await expect(
      userQuery(db, user, `insert into public.questions (concept_id, prompt, correct_answer, wrong_answers, explanation) values ('nao-existe', 'p', 'c', '{a,b,d,e}', 'x')`),
    ).rejects.toThrow(/unknown concept/);
  });
});

describe('personal concepts', () => {
  it(`allows ${LIMITS.personalConceptsPerUser} per learner`, async () => {
    const user = await createUser(db);
    await withoutTriggers(
      db,
      `insert into public.concepts (id, owner_id, track, chapter, title)
       select public.personal_concept_id('c' || g, $1), $1, 'js', 'personal', 'C' || g from generate_series(1, $2) as g`,
      [user, LIMITS.personalConceptsPerUser - 1],
    );
    const insert = (slug: string) =>
      userQuery(db, user, `insert into public.concepts (id, owner_id, track, chapter, title) values (public.personal_concept_id($1, $2), $2, 'js', 'personal', 'X')`, [
        slug,
        user,
      ]);
    await expect(insert('quase-cheio')).resolves.toEqual([]);
    await expect(insert('cheio')).rejects.toThrow(/50 personal concepts/);
  });

  it('must use the id derived from the owner', async () => {
    const user = await createUser(db);
    await expect(
      userQuery(db, user, `insert into public.concepts (id, owner_id, track, chapter, title) values ('sem-sufixo', $1, 'js', 'personal', 'X')`, [user]),
    ).rejects.toThrow(/concept_id_format/);
  });

  it('live in the personal chapter, without a depth', async () => {
    const user = await createUser(db);
    const insert = (chapter: string) =>
      userQuery(
        db,
        user,
        `insert into public.concepts (id, owner_id, track, chapter, title) values (public.personal_concept_id('p', $1), $1, 'js', $2, 'X')`,
        [user, chapter],
      );
    await expect(insert('closures')).rejects.toThrow(/concept_personal_chapter/);
    await expect(insert('Não É Slug')).rejects.toThrow(/concept_chapter_is_slug/);
    // The depth belongs to the catalog: learners can't write it at all, and the table refuses it anyway.
    await expect(
      userQuery(db, user, `insert into public.concepts (id, owner_id, track, chapter, depth, title) values (public.personal_concept_id('p', $1), $1, 'js', 'personal', 'deep', 'X')`, [user]),
    ).rejects.toThrow(/permission denied/);
    await expect(
      db.query(`insert into public.concepts (id, owner_id, track, chapter, depth, title) values (public.personal_concept_id('q', $1), $1, 'js', 'personal', 'deep', 'X')`, [user]),
    ).rejects.toThrow(/concept_personal_chapter/);
    await expect(
      db.query(`insert into public.concepts (id, track, chapter, depth, title) values ('novo', 'js', 'personal', 'deep', 'X')`),
    ).rejects.toThrow(/concept_personal_chapter/);
    await expect(
      db.query(`insert into public.concepts (id, track, chapter, depth, title) values ('novo', 'js', 'intro', 'facil', 'X')`),
    ).rejects.toThrow(/concept_depth_is_known/);
    await expect(insert('personal')).resolves.toEqual([]);
  });

  it(`limits title to ${TEXT_LIMITS.conceptTitle} and summary to ${TEXT_LIMITS.conceptSummary} characters`, async () => {
    const user = await createUser(db);
    const insert = (title: string, summary: string) =>
      userQuery(db, user, `insert into public.concepts (id, owner_id, track, chapter, title, summary) values (public.personal_concept_id('t', $1), $1, 'js', 'personal', $2, $3)`, [
        user,
        title,
        summary,
      ]);
    await expect(insert('x'.repeat(TEXT_LIMITS.conceptTitle + 1), '')).rejects.toThrow(/concept_title/);
    await expect(insert('X', 'x'.repeat(TEXT_LIMITS.conceptSummary + 1))).rejects.toThrow(/concept_summary/);
  });
});

describe('profile', () => {
  let user: string;
  beforeAll(async () => {
    user = await createUser(db);
  });
  const update = (sql: string, params: unknown[] = []) => userQuery(db, user, `update public.profiles set ${sql}`, params);

  it('limits text fields', async () => {
    await expect(update('display_name = $1', ['x'.repeat(TEXT_LIMITS.displayName + 1)])).rejects.toThrow(/profile_display_name/);
    await expect(update('learning_profile = $1', ['x'.repeat(TEXT_LIMITS.learningProfile + 1)])).rejects.toThrow(
      /profile_learning_profile/,
    );
    await expect(update('learning_profile = $1', ['x'.repeat(TEXT_LIMITS.learningProfile)])).resolves.toEqual([]);
  });

  it(`limits interests to ${COUNT_LIMITS.interestsMax} items of ${TEXT_LIMITS.interest} characters`, async () => {
    const items = (n: number) => Array.from({ length: n }, (_, i) => `tema ${i}`);
    await expect(update('interests = $1', [items(COUNT_LIMITS.interestsMax)])).resolves.toEqual([]);
    await expect(update('interests = $1', [items(COUNT_LIMITS.interestsMax + 1)])).rejects.toThrow(/profile_interests/);
    await expect(update('interests = $1', [['x'.repeat(TEXT_LIMITS.interest + 1)]])).rejects.toThrow(/profile_interests/);
  });

  it(`keeps the daily goal between ${COUNT_LIMITS.dailyGoalMin} and ${COUNT_LIMITS.dailyGoalMax}`, async () => {
    await expect(update('daily_goal = $1', [COUNT_LIMITS.dailyGoalMin - 1])).rejects.toThrow(/profile_daily_goal/);
    await expect(update('daily_goal = $1', [COUNT_LIMITS.dailyGoalMax + 1])).rejects.toThrow(/profile_daily_goal/);
    await expect(update('daily_goal = $1', [COUNT_LIMITS.dailyGoalMax])).resolves.toEqual([]);
  });
});

describe('journal', () => {
  const add = (user: string, text = 'Anotação.') =>
    userQuery<{ id: string }>(db, user, `insert into public.journal (kind, text) values ('insight', $1) returning id`, [text]);

  it(`limits text to ${TEXT_LIMITS.journalText} characters`, async () => {
    const user = await createUser(db);
    await expect(add(user, 'x'.repeat(TEXT_LIMITS.journalText + 1))).rejects.toThrow(/journal_text/);
    await expect(add(user, '   ')).rejects.toThrow(/journal_text/);
  });

  it(`allows ${LIMITS.journalEntriesPerDay} entries per day, even after deleting some`, async () => {
    const user = await createUser(db);
    for (let i = 0; i < LIMITS.journalEntriesPerDay; i++) await add(user);
    await userQuery(db, user, 'delete from public.journal');
    await expect(add(user)).rejects.toThrow(/40 journal entries per day/);
  });

  it(`keeps the latest ${LIMITS.journalEntriesKept} entries`, async () => {
    const user = await createUser(db);
    await withoutTriggers(
      db,
      `insert into public.journal (user_id, kind, text, created_at)
       select $1, 'insight', 'antiga ' || g, now() - interval '1 day' - g * interval '1 minute' from generate_series(1, $2) as g`,
      [user, LIMITS.journalEntriesKept],
    );
    const [entry] = await add(user, 'nova');
    expect(await count('select count(*)::int as n from public.journal where user_id = $1', [user])).toBe(LIMITS.journalEntriesKept);
    expect(await count('select count(*)::int as n from public.journal where id = $1', [entry!.id])).toBe(1);
    expect(await count(`select count(*)::int as n from public.journal where user_id = $1 and text = 'antiga ${LIMITS.journalEntriesKept}'`, [user])).toBe(0);
  });
});

describe('answers', () => {
  it(`keep the latest ${LIMITS.answersKept} per learner; mastery keeps its totals`, async () => {
    const user = await createUser(db);
    const question = await insertQuestion(db, user);
    await withoutTriggers(
      db,
      `insert into public.answers (user_id, question_id, concept_id, correct, chosen_answer, answered_at)
       select $1, $2, 'js-closures', true, 'certa', now() - interval '2 days' - g * interval '1 second' from generate_series(1, $3) as g`,
      [user, question, LIMITS.answersKept],
    );
    await userQuery(db, user, `insert into public.mastery (concept_id, due_on, correct_count) values ('js-closures', current_date, 1000)`);
    await userQuery(db, user, `insert into public.answers (question_id, correct, chosen_answer) values ($1, false, 'e1')`, [question]);

    expect(await count('select count(*)::int as n from public.answers where user_id = $1', [user])).toBe(LIMITS.answersKept);
    expect(await count('select count(*)::int as n from public.answers where user_id = $1 and not correct', [user])).toBe(1);
    expect(await count('select correct_count as n from public.mastery where user_id = $1', [user])).toBe(1000);
  });

  it(`limits the chosen answer to ${TEXT_LIMITS.answer} characters and takes the concept from the question`, async () => {
    const user = await createUser(db);
    const question = await insertQuestion(db, user, { concept_id: 'js-scope' });
    await expect(
      userQuery(db, user, 'insert into public.answers (question_id, correct, chosen_answer) values ($1, false, $2)', [question, 'x'.repeat(TEXT_LIMITS.answer + 1)]),
    ).rejects.toThrow(/answer_chosen_answer/);
    const [row] = await userQuery(db, user, `insert into public.answers (question_id, correct, chosen_answer) values ($1, true, 'certa') returning concept_id`, [question]);
    expect(row).toEqual({ concept_id: 'js-scope' });
  });

  it('count towards the study day in the learner timezone, never in the future', async () => {
    const user = await createUser(db, { timezone: 'Asia/Tokyo' });
    const question = await insertQuestion(db, user);
    await userQuery(db, user, `insert into public.answers (question_id, correct, chosen_answer, answered_at) values ($1, true, 'certa', now() + interval '3 days')`, [question]);
    await userQuery(db, user, `insert into public.answers (question_id, correct, chosen_answer) values ($1, true, 'certa')`, [question]);
    const rows = await userQuery(db, user, `select day = (now() at time zone 'Asia/Tokyo')::date as today, reviews from public.study_days`);
    expect(rows).toEqual([{ today: true, reviews: 2 }]);
  });
});

describe('agent tokens', () => {
  it(`allow ${LIMITS.activeAgentTokens} active tokens; a revoked one frees a slot and stays revoked`, async () => {
    const user = await createUser(db);
    for (let i = 0; i < LIMITS.activeAgentTokens; i++) await createToken(db, user, `token ${i}`);
    await expect(createToken(db, user)).rejects.toThrow(/5 active agent tokens/);

    const [revoked] = await userQuery<{ id: string }>(
      db,
      user,
      `update public.agent_tokens set revoked_at = now() where id = (select id from public.agent_tokens order by created_at limit 1) returning id`,
    );
    await expect(createToken(db, user)).resolves.toMatch(/^lume_[0-9a-f]{64}$/);
    await userQuery(db, user, 'update public.agent_tokens set revoked_at = null where id = $1', [revoked!.id]);
    expect(await count('select count(*)::int as n from public.agent_tokens where id = $1 and revoked_at is not null', [revoked!.id])).toBe(1);
  });

  it(`limit names to ${TEXT_LIMITS.tokenName} characters`, async () => {
    const user = await createUser(db);
    await expect(createToken(db, user, 'x'.repeat(TEXT_LIMITS.tokenName + 1))).rejects.toThrow(/agent_token_name/);
    await expect(createToken(db, user, '  ')).rejects.toThrow(/agent_token_name/);
  });

  it(`keep the latest ${LIMITS.revokedAgentTokensKept} revoked tokens`, async () => {
    const user = await createUser(db);
    await withoutTriggers(
      db,
      `insert into public.agent_tokens (user_id, name, token_hash, revoked_at)
       select $1::uuid, 'velho ' || g, encode(sha256(convert_to($1::text || g, 'UTF8')), 'hex'), now() - g * interval '1 day'
       from generate_series(1, $2) as g`,
      [user, LIMITS.revokedAgentTokensKept],
    );
    await createToken(db, user, 'novo');
    await userQuery(db, user, `update public.agent_tokens set revoked_at = now() where name = 'novo'`);
    expect(await count('select count(*)::int as n from public.agent_tokens where user_id = $1', [user])).toBe(LIMITS.revokedAgentTokensKept);
    expect(await count(`select count(*)::int as n from public.agent_tokens where user_id = $1 and name = 'novo'`, [user])).toBe(1);
  });

  it('store only a sha256 hash of the token', async () => {
    const user = await createUser(db);
    const token = await createToken(db, user);
    const { rows } = await db.query<{ matches: boolean }>(
      `select token_hash = encode(sha256(convert_to($2, 'UTF8')), 'hex') as matches from public.agent_tokens where user_id = $1`,
      [user, token],
    );
    expect(rows).toEqual([{ matches: true }]);
    expect(await count(`select count(*)::int as n from public.agent_tokens where token_hash like '%' || $1 || '%'`, [token.slice(5, 20)])).toBe(0);
  });
});
