import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb, createToken, createUser, userQuery } from '../../../supabase/tests/db';
import { runTool } from '../src/server';
import { SupabaseBackend, type RpcClient } from '../src/supabaseBackend';
import { createTools } from '../src/tools';
import { validExercise, validLesson, validQuestion } from './fakeBackend';
import { runRpc } from './pgliteRpc';

/**
 * A thin stand-in for supabase-js: runs the RPC in PGlite as the `anon` role, like PostgREST does
 * with the anon key. Everything but the network is the real thing.
 */
function pgliteRpc(db: PGlite): RpcClient {
  return { rpc: (fn, args) => runRpc(db, { role: 'anon' }, fn, args) };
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

  it('criar_exercicio, listar_exercicios and aposentar_exercicio go through the exercise RPCs', async () => {
    const created = await call('criar_exercicio', { exercicios: [validExercise] });
    expect(created.isError, created.text).toBe(false);
    const [row] = await userQuery<{ id: string; title: string; tests: unknown[] }>(db, userId, 'select id, title, tests from public.exercises');
    expect(row).toMatchObject({ title: validExercise.title, tests: validExercise.tests });

    // The learner works on it in the app; the agent then sees how it went.
    await userQuery(
      db,
      userId,
      `update public.exercises set code = 'function makeCounter() {}', attempts = 1, last_run_at = now(), last_passed = 0, last_total = 2 where id = $1`,
      [row!.id],
    );
    const listed = await call('listar_exercicios', { conceito: 'js-closures' });
    expect(listed.text).toContain('Situação: em andamento (1 execução, última: 0/2 testes passando em ');
    expect(listed.text).toContain('function makeCounter() {}');
    expect((await call('ler_contexto')).text).toMatch(/- js-closures · .+: 1 exercício: 0 resolvidos, 1 em andamento, 0 não começados; última execução 0\/2 testes/);

    expect((await call('aposentar_exercicio', { exercicioId: row!.id })).text).toContain('aposentado');
    expect((await call('aposentar_exercicio', { exercicioId: row!.id })).text).toContain('Exercício não encontrado');
    expect((await call('criar_exercicio', { exercicios: [{ ...validExercise, conceptId: 'nao-existe' }] })).text).toBe(
      'Exercício 1 recusado: Conceito desconhecido: nao-existe. Veja os ids com listar_conceitos ou crie um com criar_conceito. Nada desta chamada foi salvo.',
    );
  });

  it('criar_licao, listar_licoes and aposentar_licao go through the lesson RPCs, and the path shows in ler_contexto', async () => {
    const created = await call('criar_licao', { ...validLesson, motivo: 'reforco' });
    expect(created.isError, created.text).toBe(false);
    const [row] = await userQuery<{ id: string; reason: string }>(db, userId, 'select id, reason from public.lessons where retired_at is null');
    expect(row!.reason).toBe('reinforcement');

    const listed = await call('listar_licoes', { conceito: 'js-closures' });
    expect(listed.text).toContain('motivo: reforço');
    expect(listed.text).toContain('ainda não lida');
    expect(listed.text).toContain(validLesson.body);

    const context = await call('ler_contexto');
    expect(context.text).toContain('## Caminho');
    expect(context.text).toContain('- Último conceito do caminho: js-closures · ');
    expect(context.text).toContain('## Reforço');
    expect(context.text).toContain('Nenhuma anotação com comentário ainda.');

    expect((await call('aposentar_licao', { licaoId: row!.id })).text).toContain('aposentada');
    expect((await call('aposentar_licao', { licaoId: row!.id })).text).toContain('Lição não encontrada');
    expect((await call('criar_licao', { ...validLesson, conceptId: 'nao-existe' })).text).toBe(
      'Conceito desconhecido: nao-existe. Veja os ids com listar_conceitos ou crie um com criar_conceito.',
    );
  });
});
