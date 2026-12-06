import { readFileSync } from 'node:fs';
import type { PGlite } from '@electric-sql/pglite';
import { LIMITS, personalConceptId } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { beforeAll, describe, expect, it } from 'vitest';
import { SEED_PATH, buildSeedSql, readCatalog } from '../scripts/seed-sql.ts';
import { createDb } from './db.ts';

let db: PGlite;
beforeAll(async () => {
  db = await createDb();
});

describe('concept seed', () => {
  it('matches the catalog in packages/core (run `npm run generate:seed -w @lume/db` if not)', () => {
    expect(readFileSync(SEED_PATH, 'utf8')).toBe(buildSeedSql(readCatalog()));
  });

  it('loads the same concepts the web app uses in local mode', async () => {
    const { rows } = await db.query<Record<string, unknown>>(
      'select id, track, chapter, depth, position, title, summary, prerequisites from public.concepts order by id collate "C"',
    );
    const expected = CONCEPT_CATALOG.map(({ id, track, chapter, depth, position, title, summary, prerequisites }) => ({
      id, track, chapter, depth, position, title, summary, prerequisites,
    })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    expect(rows).toEqual(expected);
  });
});

describe('shared rules', () => {
  it('uses the same limits as packages/core', async () => {
    const { rows } = await db.query<{ limits: Record<string, number> }>('select private.limits() as limits');
    expect(rows[0]?.limits).toEqual(LIMITS);
  });

  it('derives personal concept ids like packages/core', async () => {
    const owner = '00000000-0000-0000-0000-000000000001';
    const { rows } = await db.query<{ id: string }>('select public.personal_concept_id($1, $2) as id', ['minha-ideia', owner]);
    expect(rows[0]?.id).toBe(await personalConceptId('minha-ideia', owner));
  });

  it('normalises options like packages/core', async () => {
    const { rows } = await db.query<{ value: string }>(`select public.normalize_option(E'  Retorna\n  UNDEFINED ') as value`);
    expect(rows[0]?.value).toBe('retorna undefined');
  });
});
