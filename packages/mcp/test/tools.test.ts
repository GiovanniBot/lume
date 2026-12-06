import { describe, expect, it } from 'vitest';
import { AgentError } from '../src/backend';
import { runTool } from '../src/server';
import { TEACHING_INSTRUCTIONS } from '../src/teaching';
import { MAX_QUESTIONS_PER_CALL, createTools } from '../src/tools';
import { concepts, context, fakeBackend, validQuestion } from './fakeBackend';

const tools = (backend: ReturnType<typeof fakeBackend>) => new Map(createTools(backend).map((tool) => [tool.name, tool]));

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

  it('groups concepts in study by track and chapter, and details only the chosen tracks', async () => {
    const { call } = setup();
    const { text } = await call('ler_contexto');
    const [first, second, closures, react1, react2, web] = concepts;
    expect(text).toContain('- Trilhas escolhidas: JavaScript (js)');
    expect(text).toMatch(new RegExp(`### JavaScript \\(js\\)\\n#### .+\\n- ${first!.id} · `));
    // Chosen track: one line per chapter with id and title, personal concepts in "Seus conceitos".
    expect(text).toContain(`: ${second!.id}: ${second!.title}\n`);
    expect(text).toContain(`: ${closures!.id}: ${closures!.title}\n`);
    expect(text).toContain('- Seus conceitos: js-minha-ideia.abc123: Minha ideia [pessoal]');
    // Other tracks: just a count and how to see them.
    expect(text).toContain('### Outras trilhas');
    expect(text).toContain('- React (react): 2 conceitos — use listar_conceitos com trilha "react" para ver');
    expect(text).toContain('- Fundamentos da web (web): 1 conceito — use listar_conceitos com trilha "web" para ver');
    expect(text).not.toContain(react1!.id);
    expect(text).not.toContain(react2!.id);
    expect(text).not.toContain(web!.id);
    expect(text).not.toMatch(/\[(base|essencial|aprofundamento)\]/);
  });

  it('lists no concept by concept when the learner has not chosen tracks', async () => {
    const { call, backend } = setup();
    backend.getContext.mockResolvedValueOnce({ ...context, profile: { ...context.profile, studyTracks: null } });
    const { text } = await call('ler_contexto');
    expect(text).toContain('- Trilhas escolhidas: (ainda não escolheu');
    expect(text).toContain('### Trilhas\n');
    expect(text).toContain('- JavaScript (js): 3 conceitos — use listar_conceitos com trilha "js" para ver');
    expect(text).not.toContain(concepts[1]!.id);

    backend.getContext.mockResolvedValueOnce({ ...context, profile: { ...context.profile, studyTracks: [] } });
    expect((await call('ler_contexto')).text).toContain('- Trilhas escolhidas: (nenhuma)');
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

  it('listar_conceitos without a filter gives an overview of tracks and chapters', async () => {
    const { call } = setup();
    const { text, isError } = await call('listar_conceitos');
    expect(isError).toBe(false);
    expect(text).toContain('## JavaScript (js) · 4 conceitos, 1 em estudo');
    expect(text).toContain('## React (react) · 2 conceitos, 0 em estudo');
    expect(text).toContain(`- ${concepts[0]!.chapter}: `);
    expect(text).toContain('- personal: Seus conceitos (1)');
    expect(text).toContain('chame listar_conceitos com trilha');
    // Overview only: no concept lines.
    expect(text).not.toContain(concepts[0]!.id);
  });

  it('listar_conceitos with a track lists every concept with depth, summary and prerequisites', async () => {
    const { call } = setup();
    const { text } = await call('listar_conceitos', { trilha: 'js' });
    expect(text).toMatch(/^# JavaScript \(js\): 4 conceitos/);
    expect(text).toContain(`(capítulo: ${concepts[0]!.chapter})`);
    expect(text).toContain('(capítulo: personal)');
    expect(text).toMatch(/\n {2}\[(base|essencial|aprofundamento)\] /);
    expect(text).toContain(`${concepts[2]!.summary} Depois de: js-scope.`);
    expect(text).not.toContain(concepts[3]!.id);
  });

  it('listar_conceitos filters by chapter and explains an unknown chapter', async () => {
    const { call } = setup();
    const { text } = await call('listar_conceitos', { trilha: 'js', capitulo: concepts[2]!.chapter });
    expect(text).toContain(concepts[2]!.id);
    expect(text).not.toContain(concepts[0]!.id);

    const unknown = await call('listar_conceitos', { trilha: 'js', capitulo: 'nao-existe' });
    expect(unknown.isError).toBe(true);
    expect(unknown.text).toMatch(/^Capítulo desconhecido na trilha JavaScript \(js\): "nao-existe"\. Capítulos dessa trilha: first-steps, .*, personal\.$/);

    const noTrack = await call('listar_conceitos', { capitulo: 'first-steps' });
    expect(noTrack.isError).toBe(true);
    expect(noTrack.text).toContain('envie também a trilha');
    expect((await call('listar_conceitos', { trilha: 'python' })).text).toContain('trilha: use um destes valores');
  });

  it('criar_conceito validates the slug and the track and returns the new id', async () => {
    const { call, backend } = setup();
    expect((await call('criar_conceito', { slug: 'Event Delegation', track: 'browser', title: 'X', summary: 'Y' })).text).toContain(
      'slug: Use só letras minúsculas',
    );
    expect((await call('criar_conceito', { slug: 'x', track: 'python', title: 'X', summary: 'Y' })).text).toContain('track: use um destes valores');
    const { text } = await call('criar_conceito', { slug: 'event-delegation', track: 'browser', title: 'Delegação', summary: 'Um ouvinte no pai.' });
    expect(text).toContain('"event-delegation.abc123"');
    expect(text).toContain('"Seus conceitos" da trilha JavaScript no navegador (browser)');
    expect(backend.addConcept).toHaveBeenCalledWith(expect.objectContaining({ track: 'browser', prerequisites: [] }));
    expect(tools(backend).get('criar_conceito')!.description).toMatch(/só quando nada do catálogo serve/);
  });

  it('criar_conceito still reads the legacy area key as the track', async () => {
    const { call, backend } = setup();
    await call('criar_conceito', { slug: 'antigo', area: 'git', title: 'Antigo', summary: 'De antes.' });
    expect(backend.addConcept).toHaveBeenCalledWith(expect.objectContaining({ slug: 'antigo', track: 'git' }));
  });

  it('anotar_no_diario checks the kind', async () => {
    const { call } = setup();
    expect((await call('anotar_no_diario', { kind: 'segredo', text: 'x' })).text).toContain('kind: use um destes valores');
    expect((await call('anotar_no_diario', { kind: 'insight', text: 'Entendeu closures.', learnerWords: true })).text).toBe('Anotado no diário.');
  });

  it('atualizar_perfil needs at least one field', async () => {
    const { call, backend } = setup();
    expect((await call('atualizar_perfil', {})).text).toContain('Envie pelo menos um destes campos: learningProfile, interests, studyTracks.');
    await call('atualizar_perfil', { interests: ['futebol', 'cozinha'] });
    expect(backend.updateProfile).toHaveBeenCalledWith({ interests: ['futebol', 'cozinha'] });
  });

  it('atualizar_perfil changes the chosen tracks, deduped and in map order', async () => {
    const { call, backend } = setup();
    expect((await call('atualizar_perfil', { studyTracks: ['react', 'js', 'react'] })).text).toBe('Perfil atualizado.');
    expect(backend.updateProfile).toHaveBeenCalledWith({ studyTracks: ['js', 'react'] });
    expect((await call('atualizar_perfil', { studyTracks: ['python'] })).isError).toBe(true);
    expect(backend.updateProfile).toHaveBeenCalledTimes(1);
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
