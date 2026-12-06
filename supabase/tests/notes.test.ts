import type { PGlite } from '@electric-sql/pglite';
import { LIMITS, TEXT_LIMITS } from '@lume/core';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, asUser, createDb, createToken, createUser, userQuery, withoutTriggers } from './db.ts';

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});

const body = 'Uma closure é uma função que lembra as variáveis do lugar onde nasceu. '.repeat(4);
const validLesson = { conceptId: 'js-closures', title: 'Closures: a mochila da função', body };

async function rpc<T = unknown>(fn: string, args: unknown[]): Promise<T> {
  const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
  return asAnon(db, async (tx) => (await tx.query<{ result: T }>(`select public.${fn}(${placeholders}) as result`, args)).rows[0]!.result);
}

/** A learner with an agent token and one lesson the agent wrote. */
async function learnerWithLesson(lesson: Partial<typeof validLesson> = {}) {
  const userId = await createUser(db);
  const token = await createToken(db, userId);
  const lessonId = await rpc<string>('agent_create_lesson', [token, JSON.stringify({ ...validLesson, ...lesson })]);
  return { userId, token, lessonId };
}

type NoteRow = { id: string; concept_id: string; lesson_id: string | null; lesson_title: string; quote: string; comment: string | null };

/** Adds a note as the learner, through RLS and the triggers, the way the app does. */
async function addNote(userId: string, lessonId: string | null, fields: Record<string, unknown> = {}): Promise<NoteRow> {
  const note = { concept_id: 'js-closures', lesson_title: 'Título', quote: 'uma função que lembra', comment: null, block: 0, start_offset: 14, end_offset: 35, ...fields };
  const [row] = await userQuery<NoteRow>(
    db,
    userId,
    `insert into public.notes (concept_id, lesson_id, lesson_title, quote, comment, block, start_offset, end_offset)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning id, concept_id, lesson_id, lesson_title, quote, comment`,
    [note.concept_id, lessonId, note.lesson_title, note.quote, note.comment, note.block, note.start_offset, note.end_offset],
  );
  return row!;
}

describe('the learner and their notes', () => {
  it('adds a note to their own lesson, which gives it its concept and title', async () => {
    const { userId, lessonId } = await learnerWithLesson();
    const note = await addNote(userId, lessonId, { concept_id: 'js-loops', lesson_title: 'Outro título', comment: 'Por que lembra?' });
    expect(note).toMatchObject({ concept_id: 'js-closures', lesson_id: lessonId, lesson_title: validLesson.title, comment: 'Por que lembra?' });
    const [owner] = await userQuery<{ mine: boolean }>(db, userId, 'select user_id = $1 as mine from public.notes where id = $2', [userId, note.id]);
    expect(owner).toEqual({ mine: true });
  });

  it('cannot attach a note to someone else\'s lesson or write it for someone else', async () => {
    const ana = await learnerWithLesson();
    const bruno = await createUser(db);
    await expect(addNote(bruno, ana.lessonId)).rejects.toThrow(/unknown lesson/);
    await expect(
      userQuery(db, bruno, `insert into public.notes (user_id, concept_id, quote, block, start_offset, end_offset) values ($1, 'js-closures', 'x', 0, 0, 1)`, [ana.userId]),
    ).rejects.toThrow(/permission denied/);
    await expect(addNote(bruno, null, { concept_id: 'nao-existe' })).rejects.toThrow(/unknown concept: nao-existe/);
  });

  it('changes only the comment; the passage and its place stay', async () => {
    const { userId, lessonId } = await learnerWithLesson();
    const { id } = await addNote(userId, lessonId);
    await userQuery(db, userId, `update public.notes set comment = 'Agora entendi.' where id = $1`, [id]);
    const [row] = await userQuery<{ comment: string; changed: boolean }>(db, userId, 'select comment, updated_at > created_at as changed from public.notes where id = $1', [id]);
    expect(row).toEqual({ comment: 'Agora entendi.', changed: true });
    await userQuery(db, userId, 'update public.notes set comment = null where id = $1', [id]);

    for (const column of ['quote', 'concept_id', 'lesson_id', 'lesson_title', 'block', 'start_offset', 'end_offset', 'created_at', 'user_id']) {
      await expect(userQuery(db, userId, `update public.notes set ${column} = ${column} where id = $1`, [id]), column).rejects.toThrow(/permission denied/);
    }
    // Even a writer with every right only changes the comment.
    await db.query(`update public.notes set quote = 'outro', block = 9, lesson_title = 'x', comment = 'ok' where id = $1`, [id]);
    const [kept] = await userQuery<NoteRow & { block: number }>(db, userId, 'select quote, block, lesson_title, comment from public.notes where id = $1', [id]);
    expect(kept).toEqual({ quote: 'uma função que lembra', block: 0, lesson_title: validLesson.title, comment: 'ok' });
  });

  it('deletes their own notes only', async () => {
    const ana = await learnerWithLesson();
    const bruno = await createUser(db);
    const { id } = await addNote(ana.userId, ana.lessonId);
    await userQuery(db, bruno, 'delete from public.notes where id = $1', [id]);
    expect(await userQuery(db, ana.userId, 'select id from public.notes')).toHaveLength(1);
    await userQuery(db, ana.userId, 'delete from public.notes where id = $1', [id]);
    expect(await userQuery(db, ana.userId, 'select id from public.notes')).toEqual([]);
  });

  it('other learners and anonymous callers see nothing', async () => {
    const ana = await learnerWithLesson();
    const bruno = await createUser(db);
    const { id } = await addNote(ana.userId, ana.lessonId);
    expect(await userQuery(db, bruno, 'select id from public.notes')).toEqual([]);
    await userQuery(db, bruno, `update public.notes set comment = 'invadido' where id = $1`, [id]);
    const [row] = await userQuery<{ comment: string | null }>(db, ana.userId, 'select comment from public.notes where id = $1', [id]);
    expect(row!.comment).toBeNull();
    await expect(asAnon(db, (tx) => tx.query('select id from public.notes'))).rejects.toThrow(/permission denied/);
  });

  it('survives its lesson being rewritten, and then deleted', async () => {
    const { userId, token, lessonId } = await learnerWithLesson();
    const { id } = await addNote(userId, lessonId, { comment: 'Guardar.' });
    await rpc('agent_create_lesson', [token, JSON.stringify({ ...validLesson, title: 'Closures, de novo' })]);
    const [retired] = await userQuery<NoteRow>(db, userId, 'select lesson_id, lesson_title from public.notes where id = $1', [id]);
    expect(retired).toEqual({ lesson_id: lessonId, lesson_title: validLesson.title });

    await db.query('delete from public.lessons where id = $1', [lessonId]);
    const [orphan] = await userQuery<NoteRow & { untouched: boolean }>(
      db,
      userId,
      'select lesson_id, lesson_title, quote, comment, updated_at = created_at as untouched from public.notes where id = $1',
      [id],
    );
    expect(orphan).toEqual({ lesson_id: null, lesson_title: validLesson.title, quote: 'uma função que lembra', comment: 'Guardar.', untouched: true });
  });
});

describe('limits', () => {
  it(`takes a passage of 1 to ${TEXT_LIMITS.noteQuote} characters, a comment up to ${TEXT_LIMITS.noteComment} and a real range`, async () => {
    const { userId, lessonId } = await learnerWithLesson();
    await expect(addNote(userId, lessonId, { quote: '🔥'.repeat(TEXT_LIMITS.noteQuote) })).resolves.toBeTruthy();
    await expect(addNote(userId, lessonId, { quote: 'x'.repeat(TEXT_LIMITS.noteQuote + 1) })).rejects.toThrow(/note_quote_1_to_1000_chars/);
    await expect(addNote(userId, lessonId, { quote: '   ' })).rejects.toThrow(/note_quote_1_to_1000_chars/);
    await expect(addNote(userId, lessonId, { comment: 'x'.repeat(TEXT_LIMITS.noteComment + 1) })).rejects.toThrow(/note_comment_1_to_1000_chars/);
    await expect(addNote(userId, lessonId, { comment: ' ' })).rejects.toThrow(/note_comment_1_to_1000_chars/);
    await expect(addNote(userId, lessonId, { end_offset: 14 })).rejects.toThrow(/note_range_not_empty/);
    await expect(addNote(userId, lessonId, { block: -1 })).rejects.toThrow(/note_block_not_negative/);
  });

  it(`allows ${LIMITS.notesPerUser} notes per learner`, async () => {
    const { userId, lessonId } = await learnerWithLesson();
    await withoutTriggers(
      db,
      `insert into public.notes (user_id, concept_id, lesson_id, quote, block, start_offset, end_offset)
       select $1, 'js-closures', $2, 'n' || g, 0, 0, 1 from generate_series(1, $3) as g`,
      [userId, lessonId, LIMITS.notesPerUser - 1],
    );
    await expect(addNote(userId, lessonId)).resolves.toBeTruthy();
    await expect(addNote(userId, lessonId)).rejects.toThrow(/at most 1000 notes/);
  });

  it(`allows ${LIMITS.notesCreatedPerDay} new notes per day, even if some were deleted`, async () => {
    const { userId, lessonId } = await learnerWithLesson();
    for (let i = 0; i < LIMITS.notesCreatedPerDay; i++) {
      const { id } = await addNote(userId, lessonId, { quote: `trecho ${i}` });
      if (i % 2 === 0) await userQuery(db, userId, 'delete from public.notes where id = $1', [id]);
    }
    await expect(addNote(userId, lessonId)).rejects.toThrow(/at most 100 notes created per day/);
  });
});

describe('agent_get_context and delete_my_data', () => {
  it('shows the 8 latest notes with a comment, cut short', async () => {
    const { userId, token, lessonId } = await learnerWithLesson();
    await addNote(userId, lessonId, { quote: 'sem comentário' });
    for (let i = 0; i < 9; i++) await addNote(userId, lessonId, { quote: `trecho ${i}`, comment: `comentário ${i}` });
    await addNote(userId, lessonId, { quote: 'q'.repeat(300), comment: 'c'.repeat(500) });
    await withoutTriggers(db, `update public.notes set created_at = now() - (100 - char_length(quote)) * interval '1 second' where user_id = $1`, [userId]);

    const context = await rpc<{ notes: Record<string, unknown>[] }>('agent_get_context', [token]);
    expect(context.notes).toHaveLength(8);
    expect(context.notes[0]).toEqual({
      conceptId: 'js-closures',
      lessonTitle: validLesson.title,
      quote: 'q'.repeat(101),
      comment: 'c'.repeat(201),
      createdAt: expect.any(String),
    });
    expect(context.notes.every((note) => note.comment !== null)).toBe(true);
    expect(context.notes.map((note) => note.quote)).not.toContain('sem comentário');

    const empty = await createUser(db);
    expect((await rpc<{ notes: unknown[] }>('agent_get_context', [await createToken(db, empty)])).notes).toEqual([]);
  });

  it('delete_my_data erases the learner\'s notes only', async () => {
    const ana = await learnerWithLesson();
    const bruno = await learnerWithLesson();
    await addNote(ana.userId, ana.lessonId);
    await addNote(bruno.userId, bruno.lessonId);
    await userQuery(db, ana.userId, 'select public.delete_my_data()');
    expect(await userQuery(db, ana.userId, 'select id from public.notes')).toEqual([]);
    expect(await userQuery(db, bruno.userId, 'select id from public.notes')).toHaveLength(1);
  });

  it('works on the OAuth path too (the learner\'s JWT, null token)', async () => {
    const { userId, lessonId } = await learnerWithLesson();
    await addNote(userId, lessonId, { comment: 'Pelo app.' });
    const context = await asUser(db, userId, async (tx) => (await tx.query<{ result: { notes: unknown[] } }>('select public.agent_get_context(null) as result')).rows[0]!.result);
    expect(context.notes).toEqual([expect.objectContaining({ comment: 'Pelo app.' })]);
  });
});
