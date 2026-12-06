import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from './db.ts';

let db: PGlite;

beforeAll(async () => {
  db = await createDb();
});

const published = async () =>
  (
    await db.query<{ tablename: string }>(
      `select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by tablename`,
    )
  ).rows.map((row) => row.tablename);

describe('realtime publication', () => {
  it('publishes the questions, the exercises and the lessons, and nothing else of the learner', async () => {
    expect(await published()).toEqual(['exercises', 'lessons', 'questions']);
  });

  it('can run again without changing anything', async () => {
    const migration = readFileSync(fileURLToPath(new URL('../migrations/20261206000002_realtime.sql', import.meta.url)), 'utf8');
    await db.exec(migration);
    expect(await published()).toEqual(['exercises', 'lessons', 'questions']);
  });
});
