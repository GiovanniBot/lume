import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite, type Transaction } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const migrationsDir = fileURLToPath(new URL('../migrations/', import.meta.url));
const shimPath = fileURLToPath(new URL('./supabase-shim.sql', import.meta.url));

/** A fresh in-memory Postgres with the Supabase shim and every migration applied. */
export async function createDb(): Promise<PGlite> {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(readFileSync(shimPath, 'utf8'));
  for (const file of readdirSync(migrationsDir).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(migrationsDir + file, 'utf8'));
  }
  return db;
}

let userCounter = 0;

/** Signs up a user the way Supabase Auth does: a row in auth.users (the trigger makes the profile). */
export async function createUser(db: PGlite, metadata: Record<string, unknown> = {}): Promise<string> {
  userCounter += 1;
  const { rows } = await db.query<{ id: string }>(
    'insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id',
    [`learner${userCounter}@example.com`, JSON.stringify(metadata)],
  );
  return rows[0]!.id;
}

type Role = { role: 'anon' } | { role: 'authenticated'; userId: string };

/**
 * Runs `fn` the way PostgREST runs a request: inside a transaction, as the `anon` or
 * `authenticated` role, with the JWT claims set. Errors roll the transaction back.
 */
export async function as<T>(db: PGlite, who: Role, fn: (tx: Transaction) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    const claims = who.role === 'authenticated' ? { sub: who.userId, role: who.role } : { role: who.role };
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await tx.exec(`set local role ${who.role}`);
    return fn(tx);
  });
}

export const asUser = <T>(db: PGlite, userId: string, fn: (tx: Transaction) => Promise<T>) =>
  as(db, { role: 'authenticated', userId }, fn);

export const asAnon = <T>(db: PGlite, fn: (tx: Transaction) => Promise<T>) => as(db, { role: 'anon' }, fn);

/** Convenience: one statement as a user, returning its rows. */
export async function userQuery<R = Record<string, unknown>>(
  db: PGlite,
  userId: string,
  sql: string,
  params: unknown[] = [],
): Promise<R[]> {
  return asUser(db, userId, async (tx) => (await tx.query<R>(sql, params)).rows);
}

export const validQuestion = {
  conceptId: 'js-closures',
  prompt: 'O que este código imprime?',
  code: 'const f = () => x;\nlet x = 1;\nconsole.log(f());',
  correctAnswer: '1',
  wrongAnswers: ['undefined', 'ReferenceError', 'null', 'NaN'],
  explanation: 'Quando f roda, x já foi inicializado.',
};

/** Inserts a question as the learner (through RLS and every trigger) and returns its id. */
export async function insertQuestion(
  db: PGlite,
  userId: string,
  overrides: Partial<Record<'concept_id' | 'prompt' | 'correct_answer', string>> = {},
): Promise<string> {
  const [row] = await userQuery<{ id: string }>(
    db,
    userId,
    `insert into public.questions (concept_id, prompt, correct_answer, wrong_answers, explanation)
     values ($1, $2, $3, $4, $5) returning id`,
    [
      overrides.concept_id ?? 'js-closures',
      overrides.prompt ?? 'Pergunta?',
      overrides.correct_answer ?? 'certa',
      ['e1', 'e2', 'e3', 'e4'],
      'Explicação.',
    ],
  );
  return row!.id;
}

/**
 * Seeds rows quickly by bypassing triggers (as Postgres replication does), so limit tests can
 * start right below a limit without hitting the hourly rate limit on the way there.
 */
export async function withoutTriggers(db: PGlite, sql: string, params: unknown[] = []): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec('set local session_replication_role = replica');
    await tx.query(sql, params);
  });
}

/** Creates an agent token for the learner, the way the web app does, and returns it. */
export async function createToken(db: PGlite, userId: string, name = 'Claude'): Promise<string> {
  const [row] = await userQuery<{ token: string }>(db, userId, 'select public.create_agent_token($1) as token', [name]);
  return row!.token;
}
