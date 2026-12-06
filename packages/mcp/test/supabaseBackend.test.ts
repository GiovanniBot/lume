import { describe, expect, it, vi } from 'vitest';
import { SupabaseBackend, type RpcClient } from '../src/supabaseBackend';
import { validQuestion } from './fakeBackend';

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
