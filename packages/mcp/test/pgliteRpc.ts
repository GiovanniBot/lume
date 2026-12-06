import type { PGlite } from '@electric-sql/pglite';
import { as } from '../../../supabase/tests/db';

export type Caller = { role: 'anon' } | { role: 'authenticated'; userId: string };

/**
 * Runs one RPC in PGlite the way PostgREST does: as the caller's role with its JWT claims,
 * arguments passed by name. Returns supabase-js's `{ data, error }` shape.
 */
export async function runRpc(
  db: PGlite,
  caller: Caller,
  fn: string,
  args: Record<string, unknown>,
): Promise<{ data: unknown; error: { message: string } | null }> {
  const names = Object.keys(args);
  const values = names.map((name) => {
    const value = args[name];
    const isTextArray = Array.isArray(value) && value.every((item) => typeof item === 'string');
    return value !== null && typeof value === 'object' && !isTextArray ? JSON.stringify(value) : value;
  });
  const sql = `select public.${fn}(${names.map((name, i) => `${name} => $${i + 1}`).join(', ')}) as result`;
  try {
    const rows = await as(db, caller, async (tx) => (await tx.query<{ result: unknown }>(sql, values)).rows);
    return { data: rows[0]?.result ?? null, error: null };
  } catch (error) {
    return { data: null, error: { message: (error as Error).message } };
  }
}
