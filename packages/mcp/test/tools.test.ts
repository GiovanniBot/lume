import { z } from 'zod';
import { describe, expect, it } from 'vitest';
import { AgentError } from '../src/backend';
import { runTool } from '../src/server';
import { TEACHING_INSTRUCTIONS } from '../src/teaching';
import { MAX_EXERCISES_PER_CALL, MAX_QUESTIONS_PER_CALL, createTools } from '../src/tools';
import { currentExercise } from '../src/format';
import { concepts, context, fakeBackend, storedExercise, validExercise, validLesson, validQuestion } from './fakeBackend';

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
      'listar_licoes',
      'criar_licao',
      'aposentar_licao',
      'listar_exercicios',
      'criar_exercicio',
      'aposentar_exercicio',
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
    expect(text).toContain('Copiar texto para o agente');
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

describe('exercises', () => {
  it('criar_exercicio validates with the core schema and saves', async () => {
    const { call, backend } = setup();
    const { text, isError } = await call('criar_exercicio', { exercicios: [validExercise] });
    expect(isError, text).toBe(false);
    expect(text).toMatch(/^1 exercício criado\. Já aparecem para a pessoa/);
    expect(backend.createExercises).toHaveBeenCalledWith([{ ...validExercise, language: 'javascript' }]);
  });

  it('criar_exercicio has no field for a solution, and refuses one', async () => {
    const { call, tools, backend } = setup();
    const shape = tools.get('criar_exercicio')!.inputShape.exercicios!;
    const schema = z.toJSONSchema(shape as z.ZodType) as { items: { properties: Record<string, { items?: { properties: object } }> } };
    expect(Object.keys(schema.items.properties)).toEqual(['conceptId', 'title', 'prompt', 'starterCode', 'tests', 'hints']);
    expect(Object.keys(schema.items.properties.tests!.items!.properties)).toEqual(['name', 'code']);
    const { text, isError } = await call('criar_exercicio', { exercicios: [{ ...validExercise, solution: 'return 1' }] });
    expect(isError).toBe(true);
    expect(text).toContain('exercicios[1]: campos desconhecidos: solution');
    expect(backend.createExercises).not.toHaveBeenCalled();
  });

  it('criar_exercicio lists every problem and caps one call', async () => {
    const { call } = setup();
    const { text } = await call('criar_exercicio', { exercicios: [{ ...validExercise, tests: [], title: '' }] });
    expect(text).toContain('exercicios[1].title: Precisa de pelo menos 1 caractere(s).');
    expect(text).toContain('exercicios[1].tests: precisa de pelo menos 1 itens');
    const many = await call('criar_exercicio', { exercicios: Array(MAX_EXERCISES_PER_CALL + 1).fill(validExercise) });
    expect(many.text).toContain(`aceita no máximo ${MAX_EXERCISES_PER_CALL} itens`);
  });

  it('criar_exercicio tells the agent to have the pack imported in local mode', async () => {
    const { call } = setup('local');
    expect((await call('criar_exercicio', { exercicios: [validExercise] })).text).toContain('Importar pacote');
  });

  it('listar_exercicios shows each exercise in full with how the learner did and their latest code', async () => {
    const { call, backend } = setup();
    const { text } = await call('listar_exercicios', { conceito: 'js-closures' });
    expect(backend.listExercises).toHaveBeenCalledWith('js-closures');
    expect(text).toContain('# 1 exercício ativo em js-closures');
    expect(text).toContain('## 1. Contador com closure · id ex-1');
    expect(text).toContain('Situação: em andamento (2 execuções, última: 1/2 testes passando em 2026-12-04 10:00 UTC)');
    expect(text).toContain('é este: **Contador com closure** (id ex-1)');
    expect(text).toContain('- a primeira chamada devolve 1: `const next = makeCounter(); expect(next()).toBe(1);`');
    expect(text).toContain('Último código da pessoa');
    expect(text).toContain('return () => n;');
    expect((await call('listar_exercicios', { conceito: 'Não É Id' })).isError).toBe(true);
  });

  it('listar_exercicios says plainly what local mode cannot show', async () => {
    const { call } = setup('local');
    const { text } = await call('listar_exercicios', {});
    expect(text).toContain('Modo local: os resultados ficam só no app');
    expect(text).not.toContain('Situação:');
    expect(text).not.toContain('é este:');
  });

  it('currentExercise picks the unsolved exercise the learner touched last', () => {
    const solved = { ...storedExercise, id: 'solved', passedAt: '2026-12-05T10:00:00Z', lastRunAt: '2026-12-05T10:00:00Z' };
    const older = { ...storedExercise, id: 'older', lastRunAt: '2026-12-03T10:00:00Z' };
    const newer = { ...storedExercise, id: 'newer', lastRunAt: '2026-12-04T12:00:00Z' };
    expect(currentExercise([older, solved, newer])?.id).toBe('newer');
    // Nothing run yet: the newest exercise with saved code.
    const saved = (id: string, createdAt: string) => ({ ...storedExercise, id, createdAt, attempts: 0, lastRunAt: null, lastPassed: null, lastTotal: null });
    const untouched = { ...saved('untouched', '2026-12-06T10:00:00Z'), code: null };
    expect(currentExercise([saved('a', '2026-12-01T10:00:00Z'), saved('b', '2026-12-02T10:00:00Z'), untouched])?.id).toBe('b');
    expect(currentExercise([solved, untouched])).toBeNull();
  });

  it('ler_contexto summarises exercises per concept, compactly', async () => {
    const { call } = setup();
    const { text } = await call('ler_contexto');
    expect(text).toContain('## Exercícios de código');
    expect(text).toMatch(/- js-closures · .+: 3 exercícios: 1 resolvido, 1 em andamento, 1 não começado; última execução 2\/4 testes/);
    expect(text).toContain('Exercícios ativos: 3 de 300 (no máximo 10 por conceito); criados por dia: no máximo 30');
    expect(text).toContain('Exercícios em aberto: 2 (meta: 3) — crie 1 com criar_exercicio');
    expect(text).toContain('travou "no exercício que está fazendo", chame listar_exercicios');
  });

  it('ler_contexto still works with a server that predates exercises', async () => {
    const { call, backend } = setup();
    const { exercises: _unused, ...older } = context;
    void _unused;
    backend.getContext.mockResolvedValueOnce(older);
    const { text } = await call('ler_contexto');
    expect(text).toContain('Nenhum ainda. Crie com criar_exercicio');
    expect(text).not.toContain('Exercícios em aberto');
  });

  it('aposentar_exercicio retires by id', async () => {
    const { call, backend } = setup();
    expect((await call('aposentar_exercicio', { exercicioId: 'ex-1' })).text).toContain('aposentado');
    expect(backend.retireExercise).toHaveBeenCalledWith('ex-1');
  });
});

describe('lessons and the path', () => {
  it('criar_licao validates with the core schema, maps motivo to the reason and saves', async () => {
    const { call, backend } = setup();
    const { text, isError } = await call('criar_licao', validLesson);
    expect(isError, text).toBe(false);
    expect(text).toMatch(/^Lição criada\. Já aparece para a pessoa no caminho/);
    expect(text).toContain('Id: l-new');
    expect(backend.createLesson).toHaveBeenCalledWith({ ...validLesson, reason: 'path' });
    await call('criar_licao', { ...validLesson, motivo: 'reforco' });
    expect(backend.createLesson).toHaveBeenLastCalledWith({ ...validLesson, reason: 'reinforcement' });
  });

  it('criar_licao refuses unknown fields and lists every problem', async () => {
    const { call, backend } = setup();
    const unknown = await call('criar_licao', { ...validLesson, solution: 'x' });
    expect(unknown.isError).toBe(true);
    expect(unknown.text).toContain('campos desconhecidos: solution');
    const invalid = await call('criar_licao', { conceptId: 'Não É Id', title: '', body: 'curto', motivo: 'outro' });
    expect(invalid.text).toContain('motivo: use um destes valores: caminho, reforco');
    const short = await call('criar_licao', { ...validLesson, title: '', body: 'curto' });
    expect(short.text).toContain('title: Precisa de pelo menos 1 caractere(s).');
    expect(short.text).toContain('body: Precisa de pelo menos 200 caractere(s).');
    expect(backend.createLesson).not.toHaveBeenCalled();
  });

  it('criar_licao tells the agent to have the pack imported in local mode', async () => {
    const { call } = setup('local');
    expect((await call('criar_licao', validLesson)).text).toContain('Importar pacote');
  });

  it('listar_licoes shows state and reason, and the text only for one concept', async () => {
    const { call, backend } = setup();
    const one = await call('listar_licoes', { conceito: 'js-closures' });
    expect(backend.listLessons).toHaveBeenCalledWith('js-closures');
    expect(one.text).toContain('# 1 lição ativa em js-closures');
    expect(one.text).toContain('## 1. Closures: a mochila da função · id l-1');
    expect(one.text).toContain('Conceito: js-closures · motivo: caminho · criada em 2026-12-01 · ainda não lida · ');
    expect(one.text).toContain(validLesson.body);
    const all = await call('listar_licoes', {});
    expect(all.text).not.toContain(validLesson.body);
    expect(all.text).toContain('chame listar_licoes com o conceito');
    expect((await call('listar_licoes', { conceito: 'Não É Id' })).isError).toBe(true);
    const local = await setup('local').call('listar_licoes', {});
    expect(local.text).toContain('Modo local');
    expect(local.text).not.toContain('ainda não lida');
  });

  it('aposentar_licao retires by id', async () => {
    const { call, backend } = setup();
    expect((await call('aposentar_licao', { licaoId: 'l-1' })).text).toContain('aposentada');
    expect(backend.retireLesson).toHaveBeenCalledWith('l-1');
  });

  it('ler_contexto shows the path: what is ready, what to prepare next, and incomplete pairs', async () => {
    const { call } = setup();
    const { text } = await call('ler_contexto');
    const [first, second] = concepts;
    expect(text).toContain('## Caminho');
    expect(text).toContain(
      '- Prontos e ainda não feitos: 2 passos (0 lições não lidas, 2 exercícios não resolvidos) em 1 conceito à frente (meta: 3 conceitos à frente)',
    );
    expect(text).toContain('- Último conceito do caminho: js-closures · ');
    expect(text).toContain(
      `- Prepare 2 conceitos, nesta ordem (lição com criar_licao, depois exercício com criar_exercicio): ${second!.id} · ${second!.title}; js-minha-ideia.abc123 · Minha ideia`,
    );
    expect(text).toContain(`- Lição sem exercício (crie um com criar_exercicio): ${first!.id}`);
    expect(text).toContain('- Exercício sem lição (crie a base com criar_licao): js-closures');
    expect(text).toContain('Lições ativas: 1 de 300 (uma por conceito); criadas por dia: no máximo 30');
  });

  it('ler_contexto suggests the first concepts of the chosen tracks for an empty path, prerequisites first', async () => {
    const { call, backend } = setup();
    backend.getContext.mockResolvedValueOnce({ ...context, profile: { ...context.profile, studyTracks: ['react'] }, path: [] });
    const { text } = await call('ler_contexto');
    const react = concepts.filter((concept) => concept.track === 'react');
    expect(text).toContain('O caminho está vazio.');
    expect(text).toContain(`nesta ordem (lição com criar_licao, depois exercício com criar_exercicio): ${react.map((c) => `${c.id} · ${c.title}`).join('; ')}`);

    backend.getContext.mockResolvedValueOnce({ ...context, profile: { ...context.profile, studyTracks: null }, path: [] });
    expect((await call('ler_contexto')).text).toContain('pergunte o que a pessoa quer estudar');
  });

  it('ler_contexto lists the concepts to reinforce, compactly', async () => {
    const { call } = setup();
    const { text } = await call('ler_contexto');
    expect(text).toContain('## Reforço (onde a pessoa está errando)');
    expect(text).toContain(
      `- ${concepts[0]!.id} · ${concepts[0]!.title}: 2 erros em 14 dias; escolheu: "3", "${'x'.repeat(60)}…"; lição do caminho de antes do último erro (não resolveu: reescreva por outro ângulo); 0 exercícios em aberto`,
    );
    const { call: localCall } = setup('local');
    expect((await localCall('ler_contexto')).text).toContain('Não disponível no modo local: as respostas das revisões ficam só no app.');
  });

  it('ler_contexto tells "Não sei" from a wrong pick, in the mistakes and in the reinforcement', async () => {
    const { call, backend } = setup();
    const [mistake] = context.recentMistakes;
    const [item] = context.reinforcement!;
    backend.getContext.mockResolvedValueOnce({
      ...context,
      recentMistakes: [{ ...mistake!, chosenAnswer: '', dontKnow: true }, mistake!],
      reinforcement: [{ ...item!, wrongCount: 3, dontKnowCount: 1 }],
    });
    const { text } = await call('ler_contexto');
    expect(text).toContain(`- [${mistake!.conceptId}] 2026-12-04 · "O que imprime?" · certa: "7" · disse que não sabe\n`);
    expect(text).not.toContain('escolheu: ""');
    expect(text).toContain('escolheu: "3"');
    expect(text).toContain(`- ${concepts[0]!.id} · ${concepts[0]!.title}: 3 erros em 14 dias (1 vez não sabia); escolheu: "3"`);

    backend.getContext.mockResolvedValueOnce({ ...context, reinforcement: [{ ...item!, dontKnowCount: 2 }] });
    expect((await call('ler_contexto')).text).toContain('2 erros em 14 dias (2 vezes não sabia);');
  });

  it('ler_contexto shows the learner comments on the bases, compactly', async () => {
    const { call, backend } = setup();
    const { text } = await call('ler_contexto');
    expect(text).toContain('## Anotações da pessoa (trechos das bases com o comentário dela)');
    expect(text).toContain(
      `- 2026-12-05 ${concepts[0]!.id} · ${concepts[0]!.title} (base "A base"): trecho "${'y'.repeat(100)}…" · comentário: "Não entendi por que isso."`,
    );
    backend.getContext.mockResolvedValueOnce({ ...context, notes: [] });
    expect((await call('ler_contexto')).text).toContain('Nenhuma anotação com comentário ainda.');
    const { notes: _notes, ...older } = context;
    void _notes;
    backend.getContext.mockResolvedValueOnce(older);
    expect((await call('ler_contexto')).text).not.toContain('## Anotações da pessoa');
    const { call: localCall } = setup('local');
    expect((await localCall('ler_contexto')).text).toContain('Não disponível no modo local: as anotações ficam só no app.');
  });

  it('ler_contexto still works with a server that predates lessons', async () => {
    const { call, backend } = setup();
    const { path: _path, reinforcement: _reinforcement, ...older } = context;
    void _path;
    void _reinforcement;
    backend.getContext.mockResolvedValueOnce({ ...older, limits: { ...context.limits, activeLessonsPerUser: undefined as unknown as number } });
    const { text } = await call('ler_contexto');
    expect(text).toContain('Este Lume ainda não tem lições (servidor antigo)');
    expect(text).toContain('Este Lume ainda não resume os erros por conceito');
    expect(text).not.toContain('Lições ativas');
  });
});
