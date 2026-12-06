import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, createDb, createToken, createUser, insertQuestion, userQuery } from './db.ts';

let db: PGlite;
let ana: string;
let bruno: string;
let anaQuestion: string;

beforeAll(async () => {
  db = await createDb();
  ana = await createUser(db, { display_name: 'Ana', timezone: 'America/Sao_Paulo' });
  bruno = await createUser(db, { full_name: 'Bruno Lima' });

  anaQuestion = await insertQuestion(db, ana);
  await userQuery(db, ana, `insert into public.answers (question_id, correct, chosen_answer) values ($1, false, 'e1')`, [anaQuestion]);
  await userQuery(db, ana, `insert into public.mastery (concept_id, box, due_on) values ('js-closures', 1, current_date)`);
  await userQuery(db, ana, `insert into public.journal (kind, text) values ('insight', 'Closure é uma mochila.')`);
  const id = (await db.query<{ id: string }>(`select public.personal_concept_id('minha-ideia', $1) as id`, [ana])).rows[0]!.id;
  await userQuery(db, ana, `insert into public.concepts (id, owner_id, track, chapter, title) values ($1, $2, 'js', 'personal', 'Minha ideia')`, [id, ana]);
  await createToken(db, ana);
});

const ownedTables = ['profiles', 'questions', 'mastery', 'answers', 'journal', 'study_days', 'agent_tokens'];

describe('signup', () => {
  it('creates a profile with the name and timezone from the sign-up metadata', async () => {
    const [profile] = await userQuery(db, ana, 'select display_name, timezone, daily_goal from public.profiles');
    expect(profile).toEqual({ display_name: 'Ana', timezone: 'America/Sao_Paulo', daily_goal: 10 });
  });

  it('takes the name from Google and falls back to the default timezone', async () => {
    const [profile] = await userQuery(db, bruno, 'select display_name, timezone from public.profiles');
    expect(profile).toEqual({ display_name: 'Bruno Lima', timezone: 'America/Sao_Paulo' });
  });
});

describe('row level security', () => {
  it.each(ownedTables)('ana sees her own %s rows', async (table) => {
    const rows = await userQuery(db, ana, `select user_id from public.${table}`);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.user_id === ana)).toBe(true);
  });

  it.each(ownedTables.filter((table) => table !== 'profiles'))('bruno sees none of ana\'s %s rows', async (table) => {
    expect(await userQuery(db, bruno, `select user_id from public.${table}`)).toEqual([]);
  });

  it('bruno sees only his own profile', async () => {
    const rows = await userQuery(db, bruno, 'select user_id from public.profiles');
    expect(rows).toEqual([{ user_id: bruno }]);
  });

  it('both see the global catalog, but only ana sees her personal concept', async () => {
    const count = async (userId: string) =>
      (await userQuery<{ global: number; personal: number }>(
        db,
        userId,
        'select count(*) filter (where owner_id is null)::int as global, count(*) filter (where owner_id is not null)::int as personal from public.concepts',
      ))[0];
    expect((await count(ana))?.personal).toBe(1);
    expect(await count(bruno)).toEqual({ global: (await count(ana))?.global, personal: 0 });
  });

  it('anonymous requests read and write nothing', async () => {
    for (const table of [...ownedTables, 'concepts']) {
      await expect(asAnon(db, (tx) => tx.query(`select 1 from public.${table}`))).rejects.toThrow(/permission denied/);
    }
  });

  it('bruno cannot update or retire ana\'s rows', async () => {
    const updated = await userQuery(db, bruno, `update public.questions set retired_at = now() where id = $1 returning id`, [anaQuestion]);
    expect(updated).toEqual([]);
    const profiles = await userQuery(db, bruno, `update public.profiles set display_name = 'x' where user_id = $1 returning user_id`, [ana]);
    expect(profiles).toEqual([]);
  });

  it('bruno cannot write rows for ana', async () => {
    await expect(
      userQuery(db, bruno, `insert into public.concepts (id, owner_id, track, chapter, title) values (public.personal_concept_id('x-y', $1), $1, 'js', 'personal', 'X')`, [ana]),
    ).rejects.toThrow(/row-level security/);
    await expect(
      userQuery(db, bruno, `insert into public.questions (user_id, concept_id, prompt, correct_answer, wrong_answers, explanation)
        values ($1, 'js-closures', 'p', 'c', '{a,b,d,e}', 'x')`, [ana]),
    ).rejects.toThrow(/permission denied/);
  });

  it('bruno cannot answer, review or note against ana\'s question or concept', async () => {
    await expect(
      userQuery(db, bruno, `insert into public.answers (question_id, correct, chosen_answer) values ($1, true, 'certa')`, [anaQuestion]),
    ).rejects.toThrow(/unknown question/);
    await expect(
      userQuery(db, bruno, `insert into public.mastery (concept_id, due_on, last_question_id) values ('js-closures', current_date, $1)`, [anaQuestion]),
    ).rejects.toThrow(/unknown question/);
    const anaConcept = (await db.query<{ id: string }>(`select public.personal_concept_id('minha-ideia', $1) as id`, [ana])).rows[0]!.id;
    await expect(
      userQuery(db, bruno, `insert into public.questions (concept_id, prompt, correct_answer, wrong_answers, explanation) values ($1, 'p', 'c', '{a,b,d,e}', 'x')`, [anaConcept]),
    ).rejects.toThrow(/unknown concept/);
    await expect(
      userQuery(db, bruno, `insert into public.journal (concept_id, kind, text) values ($1, 'insight', 'x')`, [anaConcept]),
    ).rejects.toThrow(/unknown concept/);
  });

  it('nobody can change the global catalog', async () => {
    await expect(userQuery(db, ana, `update public.concepts set title = 'x' where id = 'js-closures'`)).rejects.toThrow(/permission denied/);
    await expect(userQuery(db, ana, `delete from public.concepts where id = 'js-closures'`)).rejects.toThrow(/permission denied/);
    await expect(
      userQuery(db, ana, `insert into public.concepts (id, owner_id, track, chapter, title) values ('novo-global', null, 'js', 'intro', 'X')`),
    ).rejects.toThrow(/row-level security/);
  });
});

describe('server-owned columns', () => {
  it('learners cannot read token hashes', async () => {
    await expect(userQuery(db, ana, 'select token_hash from public.agent_tokens')).rejects.toThrow(/permission denied/);
  });

  it('learners cannot create tokens directly (only through create_agent_token)', async () => {
    await expect(
      userQuery(db, ana, `insert into public.agent_tokens (user_id, name, token_hash) values ($1, 'x', repeat('a', 64))`, [ana]),
    ).rejects.toThrow(/permission denied/);
  });

  it('learners cannot edit questions, only retire them', async () => {
    await expect(userQuery(db, ana, `update public.questions set prompt = 'x' where id = $1`, [anaQuestion])).rejects.toThrow(
      /permission denied/,
    );
  });

  it('learners cannot write study days or rate counters', async () => {
    await expect(userQuery(db, ana, `insert into public.study_days (user_id, day, reviews) values ($1, current_date, 99)`, [ana])).rejects.toThrow(
      /permission denied/,
    );
    await expect(userQuery(db, ana, 'delete from private.rate_limits')).rejects.toThrow(/permission denied/);
  });

  it('learners cannot call internal helpers', async () => {
    await expect(userQuery(db, ana, `select private.agent_user('x')`)).rejects.toThrow(/permission denied/);
    await expect(asAnon(db, (tx) => tx.query('select public.delete_my_data()'))).rejects.toThrow(/permission denied/);
  });

  it('a profile accepts only known timezones', async () => {
    await expect(userQuery(db, ana, `update public.profiles set timezone = 'Lua/Cratera'`)).rejects.toThrow(/unknown timezone/);
    const [row] = await userQuery(db, bruno, `update public.profiles set timezone = 'Europe/Lisbon', daily_goal = 15 returning timezone, daily_goal`);
    expect(row).toEqual({ timezone: 'Europe/Lisbon', daily_goal: 15 });
  });

  it('a profile accepts only known study tracks', async () => {
    await expect(userQuery(db, bruno, `update public.profiles set study_tracks = '{js,python}'`)).rejects.toThrow(
      /profile_study_tracks_are_known/,
    );
    const [row] = await userQuery(db, bruno, `update public.profiles set study_tracks = '{web,css}' returning study_tracks`);
    expect(row).toEqual({ study_tracks: ['web', 'css'] });
    const [skipped] = await userQuery(db, bruno, `update public.profiles set study_tracks = '{}' returning study_tracks`);
    expect(skipped).toEqual({ study_tracks: [] });
  });
});
