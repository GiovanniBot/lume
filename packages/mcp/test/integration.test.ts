import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asAnon, createDb, createToken, createUser, userQuery } from '../../../supabase/tests/db';
import { runTool } from '../src/server';
import { SupabaseBackend, type RpcClient } from '../src/supabaseBackend';
import { createTools } from '../src/tools';
import { validQuestion } from './fakeBackend';

/**
 * A thin stand-in for supabase-js: runs the RPC in PGlite as the `anon` role, like PostgREST does
 * with the anon key, passing arguments by name. Everything but the network is the real thing.
 */
function pgliteRpc(db: PGlite): RpcClient {
  return {
    async rpc(fn, args) {
      const names = Object.keys(args);
      const values = names.map((name) => {
        const value = args[name];
        const isTextArray = Array.isArray(value) && value.every((item) => typeof item === 'string');
        return value !== null && typeof value === 'object' && !isTextArray ? JSON.stringify(value) : value;
      });
      const sql = `select public.${fn}(${names.map((name, i) => `${name} => $${i + 1}`).join(', ')}) as result`;
      try {
        const rows = await asAnon(db, async (tx) => (await tx.query<{ result: unknown }>(sql, values)).rows);
        return { data: rows[0]?.result ?? null, error: null };
      } catch (error) {
        return { data: null, error: { message: (error as Error).message } };
      }
    },
  };
}

let db: PGlite;
let userId: string;
let call: (name: string, args?: unknown) => Promise<{ text: string; isError: boolean }>;

beforeAll(async () => {
  db = await createDb();
  userId = await createUser(db);
  const token = await createToken(db, userId);
  const tools = new Map(createTools(new SupabaseBackend(pgliteRpc(db), token)).map((tool) => [tool.name, tool]));
  call = async (name, args = {}) => {
    const result = await runTool(tools.get(name)!, args);
    return { text: result.content.map((part) => (part.type === 'text' ? part.text : '')).join(''), isError: result.isError === true };
  };
}, 60_000);

describe('tools against the real SQL RPCs (PGlite)', () => {
  it('criar_perguntas puts a row in questions', async () => {
    const { text, isError } = await call('criar_perguntas', { perguntas: [validQuestion] });
    expect(isError, text).toBe(false);
    const rows = await userQuery<{ prompt: string; source: string; wrong: number }>(
      db,
      userId,
      'select prompt, source, cardinality(wrong_answers) as wrong from public.questions',
    );
    expect(rows).toEqual([{ prompt: validQuestion.prompt, source: 'agent', wrong: 8 }]);

    const listed = await call('listar_perguntas', { conceito: 'js-closures' });
    expect(listed.text).toContain(validQuestion.prompt);
  });

  it('ler_contexto reads the learner from the database', async () => {
    const { text, isError } = await call('ler_contexto');
    expect(isError, text).toBe(false);
    expect(text).toMatch(/js-closures · .+: vermelho \(começando\), 1 pergunta/);
    expect(text).toContain('Trilhas escolhidas: (ainda não escolheu');
    expect(text).toContain('- JavaScript (js): ');
  });

  it('criar_conceito, anotar_no_diario and atualizar_perfil write through', async () => {
    const concept = await call('criar_conceito', { slug: 'event-delegation', track: 'browser', title: 'Delegação', summary: 'Um ouvinte no pai.' });
    expect(concept.text).toMatch(/"event-delegation\.[0-9a-f]{6}"/);
    expect((await call('anotar_no_diario', { kind: 'analogy', text: 'Fila do banco.', learnerWords: true })).isError).toBe(false);
    const profile = await call('atualizar_perfil', { learningProfile: 'Gosta de exemplos curtos.', interests: ['xadrez'], studyTracks: ['browser', 'js'] });
    expect(profile.isError, profile.text).toBe(false);

    const context = await call('ler_contexto');
    expect(context.text).toContain('Gosta de exemplos curtos.');
    expect(context.text).toContain('Interesses: xadrez');
    expect(context.text).toContain('Trilhas escolhidas: JavaScript (js), JavaScript no navegador (browser)');
    expect(context.text).toContain('Fila do banco.');
    expect(context.text).toMatch(/- Seus conceitos: event-delegation\.[0-9a-f]{6}: Delegação \[pessoal\]/);
    expect(context.text).toContain('- React (react): ');

    const personal = await call('listar_conceitos', { trilha: 'browser', capitulo: 'personal' });
    expect(personal.text).toMatch(/event-delegation\.[0-9a-f]{6} · Delegação \[pessoal\]/);
  });

  it('aposentar_pergunta retires, and database errors come back in Portuguese', async () => {
    const [row] = await userQuery<{ id: string }>(db, userId, 'select id from public.questions limit 1');
    expect((await call('aposentar_pergunta', { perguntaId: row!.id })).text).toContain('aposentada');
    expect((await call('aposentar_pergunta', { perguntaId: row!.id })).text).toContain('Pergunta não encontrada');
    expect((await call('criar_perguntas', { perguntas: [{ ...validQuestion, conceptId: 'nao-existe' }] })).text).toBe(
      'Pergunta 1 recusada: Conceito desconhecido: nao-existe. Veja os ids com listar_conceitos ou crie um com criar_conceito. Nada desta chamada foi salvo.',
    );
  });
});
