import { describe, expect, it } from 'vitest';
import { AgentError } from '../src/backend';
import { runTool } from '../src/server';
import { TEACHING_INSTRUCTIONS } from '../src/teaching';
import { MAX_QUESTIONS_PER_CALL, createTools } from '../src/tools';
import { fakeBackend, validQuestion } from './fakeBackend';

function setup(mode: 'cloud' | 'local' = 'cloud') {
  const backend = fakeBackend(mode);
  const tools = new Map(createTools(backend).map((tool) => [tool.name, tool]));
  const call = async (name: string, args: unknown = {}) => {
    const result = await runTool(tools.get(name)!, args);
    const text = result.content.map((part) => (part.type === 'text' ? part.text : '')).join('');
    return { text, isError: result.isError === true };
  };
  return { backend, tools, call };
}

describe('tool list', () => {
  it('has the Portuguese tools, each with a description that says when to use it', () => {
    const { tools } = setup();
    expect([...tools.keys()]).toEqual([
      'como_ensinar',
      'ler_contexto',
      'listar_conceitos',
      'listar_perguntas',
      'criar_perguntas',
      'aposentar_pergunta',
      'criar_conceito',
      'anotar_no_diario',
      'atualizar_perfil',
    ]);
    for (const tool of tools.values()) expect(tool.description.length).toBeGreaterThan(60);
    expect(tools.get('criar_perguntas')!.description).toMatch(/8 a 10 erradas plausíveis/);
    expect(tools.get('criar_perguntas')!.description).toMatch(/uma única resposta certa/);
  });
});

describe('como_ensinar', () => {
  it('returns the teaching instructions from docs/', async () => {
    const { call } = setup();
    const { text } = await call('como_ensinar');
    expect(text).toBe(TEACHING_INSTRUCTIONS);
    expect(text).toMatch(/^# Como ensinar no Lume/);
  });
});

describe('ler_contexto', () => {
  it('formats profile, concepts with colour, mistakes with the chosen option, journal and limits', async () => {
    const { call } = setup();
    const { text } = await call('ler_contexto');
    expect(text).toContain('Gosta de exemplos com futebol.');
    expect(text).toMatch(/js-\S+ · .+: amarelo \(firmando\), caixa 2, 3 perguntas, 4 acertos \/ 1 erros, próxima revisão 2026-12-08/);
    expect(text).toContain('## Ainda sem perguntas');
    expect(text).toContain('escolheu: "3"');
    expect(text).toContain('analogia (palavras da pessoa): Closure é uma mochila.');
    expect(text).toContain('Perguntas ativas: 3 de 600');
  });

  it('says plainly what local mode cannot show', async () => {
    const { call } = setup('local');
    const { text } = await call('ler_contexto');
    expect(text).toContain('Modo local');
    expect(text).toContain('Não disponível no modo local.');
  });
});

describe('criar_perguntas', () => {
  it('validates with the core schema and saves', async () => {
    const { call, backend } = setup();
    const { text, isError } = await call('criar_perguntas', { perguntas: [validQuestion, validQuestion] });
    expect(isError).toBe(false);
    expect(text).toMatch(/^2 perguntas criadas\./);
    expect(backend.createQuestions).toHaveBeenCalledWith([expect.objectContaining({ conceptId: 'js-closures' }), expect.anything()]);
  });

  it('rejects invalid questions before calling the backend, listing every problem in Portuguese', async () => {
    const { call, backend } = setup();
    const { text, isError } = await call('criar_perguntas', {
      perguntas: [
        validQuestion,
        { ...validQuestion, wrongAnswers: ['2', 'a', 'a'], explanation: '' },
      ],
    });
    expect(isError).toBe(true);
    expect(backend.createQuestions).not.toHaveBeenCalled();
    expect(text).toContain('Entrada inválida');
    expect(text).toContain('perguntas[2].wrongAnswers: precisa de pelo menos 4 itens');
    expect(text).toContain('perguntas[2].wrongAnswers[1]: Igual à resposta certa.');
    expect(text).toContain('perguntas[2].wrongAnswers[3]: Alternativa repetida.');
    expect(text).toContain('perguntas[2].explanation: Precisa de pelo menos 1 caractere(s).');
  });

  it('caps one call', async () => {
    const { call } = setup();
    const { text } = await call('criar_perguntas', { perguntas: Array(MAX_QUESTIONS_PER_CALL + 1).fill(validQuestion) });
    expect(text).toContain(`aceita no máximo ${MAX_QUESTIONS_PER_CALL} itens`);
  });

  it('passes backend errors through as tool errors', async () => {
    const { call, backend } = setup();
    backend.createQuestions.mockRejectedValueOnce(new AgentError('Limite atingido: no máximo 40 perguntas criadas por hora.'));
    expect(await call('criar_perguntas', { perguntas: [validQuestion] })).toEqual({
      text: 'Limite atingido: no máximo 40 perguntas criadas por hora.',
      isError: true,
    });
  });

  it('tells the agent to have the pack imported in local mode', async () => {
    const { call } = setup('local');
    const { text } = await call('criar_perguntas', { perguntas: [validQuestion] });
    expect(text).toContain('Importar pacote');
  });
});

describe('other tools', () => {
  it('listar_perguntas needs a valid concept id', async () => {
    const { call, backend } = setup();
    expect((await call('listar_perguntas', { conceito: 'Não É Id' })).isError).toBe(true);
    expect(backend.listQuestions).not.toHaveBeenCalled();
    expect((await call('listar_perguntas', { conceito: 'js-closures' })).text).toBe('Nenhuma pergunta ativa em js-closures.');
  });

  it('listar_conceitos filters by area', async () => {
    const { call } = setup();
    const { text } = await call('listar_conceitos', { area: 'ts' });
    expect(text).not.toContain('## JavaScript');
  });

  it('criar_conceito validates the slug and returns the new id', async () => {
    const { call, backend } = setup();
    expect((await call('criar_conceito', { slug: 'Event Delegation', area: 'web', title: 'X', summary: 'Y' })).text).toContain(
      'slug: Use só letras minúsculas',
    );
    const { text } = await call('criar_conceito', { slug: 'event-delegation', area: 'web', title: 'Delegação', summary: 'Um ouvinte no pai.' });
    expect(text).toContain('"event-delegation.abc123"');
    expect(backend.addConcept).toHaveBeenCalledWith(expect.objectContaining({ prerequisites: [] }));
  });

  it('anotar_no_diario checks the kind', async () => {
    const { call } = setup();
    expect((await call('anotar_no_diario', { kind: 'segredo', text: 'x' })).text).toContain('kind: use um destes valores');
    expect((await call('anotar_no_diario', { kind: 'insight', text: 'Entendeu closures.', learnerWords: true })).text).toBe('Anotado no diário.');
  });

  it('atualizar_perfil needs at least one field', async () => {
    const { call, backend } = setup();
    expect((await call('atualizar_perfil', {})).text).toContain('Envie learningProfile, interests ou os dois.');
    await call('atualizar_perfil', { interests: ['futebol', 'cozinha'] });
    expect(backend.updateProfile).toHaveBeenCalledWith({ interests: ['futebol', 'cozinha'] });
  });

  it('aposentar_pergunta explains the local-mode caveat', async () => {
    const { call } = setup('local');
    expect((await call('aposentar_pergunta', { perguntaId: 'abc' })).text).toContain('continua no app');
  });

  it('turns unexpected failures into a readable tool error', async () => {
    const { call, backend } = setup();
    backend.getContext.mockRejectedValueOnce(new Error('boom'));
    expect(await call('ler_contexto')).toEqual({ text: expect.stringContaining('Erro inesperado no servidor do Lume: boom'), isError: true });
  });
});
