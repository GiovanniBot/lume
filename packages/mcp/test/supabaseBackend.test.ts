import { describe, expect, it, vi } from 'vitest';
import { SupabaseBackend, type RpcClient } from '../src/supabaseBackend';
import { validExercise, validLesson, validQuestion } from './fakeBackend';

function mockClient(result: { data?: unknown; error?: { message: string } | null } = {}) {
  const rpc = vi.fn(async () => ({ data: result.data ?? null, error: result.error ?? null }));
  return { client: { rpc } satisfies RpcClient, rpc };
}

const TOKEN = 'lume_' + 'a'.repeat(64);

describe('SupabaseBackend request shapes', () => {
  it('sends the token and snake_case argument names the RPCs expect', async () => {
    const { client, rpc } = mockClient({ data: [] });
    const backend = new SupabaseBackend(client, TOKEN);

    await backend.getContext();
    await backend.listQuestions('js-closures');
    await backend.createQuestions([{ ...validQuestion }]);
    await backend.retireQuestion('00000000-0000-4000-8000-000000000000');
    await backend.addConcept({ slug: 'x-y', track: 'js', title: 'X', summary: 'Y', prerequisites: [] });
    await backend.addJournal({ conceptId: null, kind: 'insight', text: 'Oi', learnerWords: false });
    await backend.updateProfile({ interests: ['futebol'] });
    await backend.updateProfile({ studyTracks: ['js', 'react'] });

    expect(rpc.mock.calls).toEqual([
      ['agent_get_context', { token: TOKEN }],
      ['agent_list_questions', { token: TOKEN, concept_id: 'js-closures' }],
      ['agent_create_questions', { token: TOKEN, questions: [validQuestion] }],
      ['agent_retire_question', { token: TOKEN, question_id: '00000000-0000-4000-8000-000000000000' }],
      ['agent_add_concept', { token: TOKEN, concept: { slug: 'x-y', track: 'js', title: 'X', summary: 'Y', prerequisites: [] } }],
      ['agent_add_journal', { token: TOKEN, entry: { conceptId: null, kind: 'insight', text: 'Oi', learnerWords: false } }],
      ['agent_update_profile', { token: TOKEN, learning_profile: null, interests: ['futebol'], study_tracks: null }],
      ['agent_update_profile', { token: TOKEN, learning_profile: null, interests: null, study_tracks: ['js', 'react'] }],
    ]);
  });

  it('checks a question id before calling', async () => {
    const { client, rpc } = mockClient();
    await expect(new SupabaseBackend(client, TOKEN).retireQuestion('abc')).rejects.toThrow(/Id de pergunta inválido/);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe('SupabaseBackend exercises', () => {
  it('sends the RPC arguments the exercise functions expect', async () => {
    const { client, rpc } = mockClient({ data: [] });
    const backend = new SupabaseBackend(client, TOKEN);
    const exercise = { ...validExercise, language: 'javascript' as const };
    await backend.listExercises('js-closures');
    await backend.listExercises();
    await backend.createExercises([exercise]);
    await backend.retireExercise('00000000-0000-4000-8000-000000000000');
    expect(rpc.mock.calls).toEqual([
      ['agent_list_exercises', { token: TOKEN, concept_id: 'js-closures' }],
      ['agent_list_exercises', { token: TOKEN, concept_id: null }],
      ['agent_create_exercises', { token: TOKEN, exercises: [exercise] }],
      ['agent_retire_exercise', { token: TOKEN, exercise_id: '00000000-0000-4000-8000-000000000000' }],
    ]);
  });

  it('checks an exercise id before calling', async () => {
    const { client, rpc } = mockClient();
    await expect(new SupabaseBackend(client, TOKEN).retireExercise('abc')).rejects.toThrow(/Id de exercício inválido/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('explains exercise limits and refused fields', async () => {
    const cases: [string, RegExp][] = [
      ['exercises[1] rejected: limit reached: at most 30 exercises created per day', /^Exercício 2 recusado: Limite atingido: no máximo 30 exercícios criados por dia\..*Nada desta chamada foi salvo\.$/],
      ['exercises[0] rejected: limit reached: at most 10 active exercises per concept (js-loops)', /no máximo 10 exercícios ativos por conceito \(js-loops\)/],
      ['exercises[0] rejected: unknown field: solution', /Campo desconhecido: solution.*nunca guarda a solução/],
      ['exercise not found: 00000000-0000-4000-8000-000000000000', /Exercício não encontrado/],
    ];
    for (const [message, expected] of cases) {
      const { client } = mockClient({ error: { message } });
      await expect(new SupabaseBackend(client, TOKEN).createExercises([])).rejects.toThrow(expected);
    }
  });
});

describe('SupabaseBackend lessons', () => {
  it('sends the RPC arguments the lesson functions expect', async () => {
    const { client, rpc } = mockClient({ data: [] });
    const backend = new SupabaseBackend(client, TOKEN);
    const lesson = { ...validLesson, reason: 'reinforcement' as const };
    await backend.listLessons('js-closures');
    await backend.listLessons();
    await backend.createLesson(lesson);
    await backend.retireLesson('00000000-0000-4000-8000-000000000000');
    expect(rpc.mock.calls).toEqual([
      ['agent_list_lessons', { token: TOKEN, concept_id: 'js-closures' }],
      ['agent_list_lessons', { token: TOKEN, concept_id: null }],
      ['agent_create_lesson', { token: TOKEN, lesson }],
      ['agent_retire_lesson', { token: TOKEN, lesson_id: '00000000-0000-4000-8000-000000000000' }],
    ]);
  });

  it('checks a lesson id before calling', async () => {
    const { client, rpc } = mockClient();
    await expect(new SupabaseBackend(client, TOKEN).retireLesson('abc')).rejects.toThrow(/Id de lição inválido/);
    expect(rpc).not.toHaveBeenCalled();
  });

  it('explains lesson limits and refused fields', async () => {
    const cases: [string, RegExp][] = [
      ['limit reached: at most 30 lessons created per day', /no máximo 30 lições criadas por dia\. Crie o resto amanhã/],
      ['limit reached: at most 300 active lessons', /no máximo 300 lições ativas\. Aposente com aposentar_licao/],
      ['unknown lesson field: solution', /Campo desconhecido: solution\. Uma lição tem só conceptId, title e body/],
      ['lesson not found: 00000000-0000-4000-8000-000000000000', /Lição não encontrada/],
    ];
    for (const [message, expected] of cases) {
      const { client } = mockClient({ error: { message } });
      await expect(new SupabaseBackend(client, TOKEN).createLesson(validLesson as never)).rejects.toThrow(expected);
    }
  });
});

describe('SupabaseBackend errors', () => {
  const failWith = (message: string) => new SupabaseBackend(mockClient({ error: { message } }).client, TOKEN);

  it('explains a rejected token', async () => {
    await expect(failWith('invalid agent token').getContext()).rejects.toThrow(/aba Agente/);
  });

  it('in session mode (OAuth), sends a null token and asks to reconnect when access is gone', async () => {
    const { client, rpc } = mockClient({ error: { message: 'invalid agent token' } });
    await expect(new SupabaseBackend(client, null).getContext()).rejects.toThrow(/reconectar o Lume nos conectores/);
    expect(rpc.mock.calls).toEqual([['agent_get_context', { token: null }]]);
  });

  it('names the limit and what to do', async () => {
    await expect(failWith('questions[2] rejected: limit reached: at most 40 questions created per hour').createQuestions([])).rejects.toThrow(
      'Pergunta 3 recusada: Limite atingido: no máximo 40 perguntas criadas por hora. Espere a próxima hora cheia e crie o resto depois. Nada desta chamada foi salvo.',
    );
    await expect(
      failWith('questions[0] rejected: limit reached: at most 20 active questions per concept (js-closures)').createQuestions([]),
    ).rejects.toThrow(/por conceito \(js-closures\)\. Aposente/);
    await expect(failWith('limit reached: at most 40 journal entries per day').addJournal({} as never)).rejects.toThrow(/amanhã/);
  });

  it('reports network failures in plain words', async () => {
    await expect(failWith('TypeError: fetch failed').getContext()).rejects.toThrow(/Não consegui falar com o Lume/);
    const throwing = { rpc: vi.fn(async () => Promise.reject(new Error('offline'))) };
    await expect(new SupabaseBackend(throwing, TOKEN).getContext()).rejects.toThrow(/Não consegui falar com o Lume/);
  });
});
