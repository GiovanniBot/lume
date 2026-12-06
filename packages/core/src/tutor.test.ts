import { describe, expect, it } from 'vitest';
import type { RunResult } from './exercise-protocol';
import {
  agentAskText,
  agentHandoffText,
  agentReviewHandoffText,
  buildReviewTutorContext,
  buildTutorContext,
  buildTutorTurns,
  contextualMessage,
  TUTOR_CONTEXT_LIMITS,
  TUTOR_HISTORY_SENT,
  TUTOR_REVIEW_SYSTEM_PROMPT,
  TUTOR_SYSTEM_PROMPT,
  type ReviewTutorContextInput,
  type TutorContextInput,
  type TutorTurn,
} from './tutor';

const exercise: TutorContextInput['exercise'] = {
  title: 'Total do carrinho',
  prompt: 'Escreva `cartTotal(items)`.',
  tests: [
    { name: 'soma um item', code: 'expect(cartTotal([{ price: 2, quantity: 3 }])).toBe(6);' },
    { name: 'carrinho vazio', code: 'expect(cartTotal([])).toBe(0);' },
  ],
  hints: ['Primeira dica', 'Segunda dica', 'Terceira dica'],
};

const result: RunResult = {
  status: 'done',
  error: null,
  tests: [
    { name: 'soma um item', passed: false, message: 'Esperava 6, recebeu 1' },
    { name: 'carrinho vazio', passed: true, message: null },
  ],
  logs: [{ level: 'log', text: 'itens: 1' }],
  logsTruncated: false,
  durationMs: 3,
};

describe('buildTutorContext', () => {
  it('has the exercise, the tests, the code and the last run', () => {
    const context = buildTutorContext({ exercise, hintsShown: 0, code: 'function cartTotal(items) {}', result });
    expect(context).toContain('# Exercício: Total do carrinho');
    expect(context).toContain('Escreva `cartTotal(items)`.');
    expect(context).toContain('1. soma um item');
    expect(context).toContain('expect(cartTotal([])).toBe(0);');
    expect(context).toContain('function cartTotal(items) {}');
    expect(context).toContain('- falhou: soma um item — Esperava 6, recebeu 1');
    expect(context).toContain('- passou: carrinho vazio');
    expect(context).toContain('Console:\nitens: 1');
  });

  it('sends only the hints already revealed', () => {
    const none = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null });
    expect(none).not.toContain('Dicas');
    expect(none).not.toContain('Primeira dica');
    const two = buildTutorContext({ exercise, hintsShown: 2, code: '', result: null });
    expect(two).toContain('1. Primeira dica\n2. Segunda dica');
    expect(two).not.toContain('Terceira dica');
  });

  it('says when nothing ran yet and when the editor is empty', () => {
    const context = buildTutorContext({ exercise, hintsShown: 0, code: '  ', result: null });
    expect(context).toContain('## Código no editor agora\n(vazio)');
    expect(context).toContain('Ainda não rodou os testes.');
  });

  it('truncates long code, failure messages and console output', () => {
    const longCode = `// start\n${'x'.repeat(TUTOR_CONTEXT_LIMITS.code * 2)}`;
    const noisy: RunResult = {
      ...result,
      status: 'syntax-error',
      error: `Erro de sintaxe ${'e'.repeat(2000)}`,
      tests: [{ name: 'soma um item', passed: false, message: 'm'.repeat(2000) }],
      logs: Array.from({ length: 80 }, (_, index) => ({ level: 'log' as const, text: `linha ${index} ${'z'.repeat(400)}` })),
      logsTruncated: true,
    };
    const context = buildTutorContext({ exercise, hintsShown: 0, code: longCode, result: noisy });
    expect(context.length).toBeLessThan(TUTOR_CONTEXT_LIMITS.code + 12000);
    expect(context).toContain('// start');
    expect(context).toContain('…');
    expect(context).toContain('(linhas anteriores cortadas)');
    expect(context).toContain('linha 79');
    expect(context).not.toContain('linha 59 ');
    expect(context).not.toContain('m'.repeat(400));
    expect(context).toContain('Erro antes dos testes: Erro de sintaxe');
  });

  it('adds a short note about the person when the profile has one', () => {
    const context = buildTutorContext({
      exercise,
      hintsShown: 0,
      code: '',
      result: null,
      profile: { displayName: 'Ana Souza', interests: ['futebol', 'cozinha'], learningProfile: 'Aprende melhor com exemplos.' + 'a'.repeat(2000) },
    });
    expect(context).toContain('Nome: Ana');
    expect(context).not.toContain('Souza');
    expect(context).toContain('Interesses: futebol, cozinha');
    expect(context).toMatch(/Como aprende: Aprende melhor com exemplos\.a+…/);
    expect(buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, profile: { displayName: '', interests: [], learningProfile: '' } })).not.toContain(
      'Sobre a pessoa',
    );
  });
});

describe('buildTutorTurns', () => {
  it('puts the context only in the new message and keeps earlier turns as typed', () => {
    const history: TutorTurn[] = [
      { role: 'user', text: 'oi' },
      { role: 'assistant', text: 'Olá! Onde travou?' },
    ];
    const turns = buildTutorTurns(history, 'Por que este teste falha?', 'CONTEXTO');
    expect(turns).toHaveLength(3);
    expect(turns.slice(0, 2)).toEqual(history);
    expect(turns[2]!.role).toBe('user');
    expect(turns[2]!.text).toContain('<estado_do_exercicio>\nCONTEXTO\n</estado_do_exercicio>');
    expect(turns[2]!.text).toMatch(/Por que este teste falha\?$/);
  });

  it('sends at most the newest messages, starting with the learner, with alternating roles', () => {
    const history: TutorTurn[] = Array.from({ length: 50 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      text: `m${index}`,
    }));
    const turns = buildTutorTurns(history, 'nova', 'C');
    expect(turns.length).toBeLessThanOrEqual(TUTOR_HISTORY_SENT);
    expect(turns[0]!.role).toBe('user');
    turns.forEach((turn, index) => index > 0 && expect(turn.role).not.toBe(turns[index - 1]!.role));
    expect(turns.at(-2)!.text).toBe('m49');
  });

  it('joins a message left without an answer (an error) with the next one', () => {
    const turns = buildTutorTurns([{ role: 'user', text: 'primeira' }, { role: 'assistant', text: '' }], 'segunda', 'C');
    expect(turns).toHaveLength(1);
    expect(turns[0]!.text).toMatch(/^primeira\n\n<estado_do_exercicio>/);
  });

  it('keeps the exercise tag by default and wraps a review question in its own', () => {
    expect(contextualMessage('C', 'oi')).toBe('<estado_do_exercicio>\nC\n</estado_do_exercicio>\n\nMensagem da pessoa:\noi');
    expect(contextualMessage('C', 'oi', 'estado_do_exercicio')).toBe(contextualMessage('C', 'oi'));
    expect(buildTutorTurns([], 'oi', 'C')).toEqual(buildTutorTurns([], 'oi', 'C', 'estado_do_exercicio'));
    const [turn] = buildTutorTurns([], 'oi', 'C', 'estado_da_pergunta');
    expect(turn!.text).toBe('<estado_da_pergunta>\nC\n</estado_da_pergunta>\n\nMensagem da pessoa:\noi');
  });

  it('does not copy the history objects', () => {
    const history: TutorTurn[] = [{ role: 'user', text: 'a' }];
    buildTutorTurns(history, 'b', 'C');
    expect(history).toEqual([{ role: 'user', text: 'a' }]);
  });
});

describe('tutor prompt', () => {
  it('forbids the solution and stays stable', () => {
    expect(TUTOR_SYSTEM_PROMPT).toContain('Nunca escreva a solução');
    expect(TUTOR_SYSTEM_PROMPT).toContain('no máximo umas 3 linhas');
    expect(TUTOR_SYSTEM_PROMPT).not.toMatch(/\$\{|Date|\d{4}-\d{2}-\d{2}/);
  });

  it('builds the text for the learner’s own agent', () => {
    expect(agentHandoffText('CTX')).toMatch(/sem me dar a solução pronta\.\n\nCTX$/);
  });

  it('asks a connected agent for help with the exercise by its title', () => {
    const text = agentAskText('Soma de pares');
    expect(text).toContain('exercício que estou fazendo no Lume ("Soma de pares")');
    expect(text).toContain('listar_exercicios');
  });
});

describe('buildReviewTutorContext', () => {
  const review: ReviewTutorContextInput = {
    question: {
      prompt: 'O que este código mostra no console?',
      code: 'const parents = { b: "a" };\nconsole.log(parents.b);',
      correctAnswer: 'a',
      explanation: 'O valor da chave `b` é "a".',
    },
    conceptTitle: 'Objetos',
    trackTitle: 'JavaScript',
    options: ['b', 'a', 'undefined'],
    chosen: 0,
  };

  it('has the question, the options as shown, the choice, the right answer and the explanation', () => {
    const context = buildReviewTutorContext(review);
    expect(context).toContain('# Pergunta de revisão (JavaScript · Objetos)');
    expect(context).toContain('O que este código mostra no console?');
    expect(context).toContain('```js\nconst parents = { b: "a" };\nconsole.log(parents.b);\n```');
    expect(context).toContain('## Alternativas\n1. b\n2. a\n3. undefined');
    expect(context).toContain('Escolheu a 1: b (errou)');
    expect(context).toContain('Resposta certa: a');
    expect(context).toContain('## Explicação do app\nO valor da chave `b` é "a".');
    expect(context).not.toContain('Sobre a pessoa');
  });

  it('says when the choice was right and leaves out a missing code block', () => {
    const context = buildReviewTutorContext({ ...review, chosen: 1, question: { ...review.question, code: null } });
    expect(context).toContain('Escolheu a 2: a (acertou)');
    expect(context).not.toContain('```');
  });

  it('truncates long text and adds the same note about the person as the exercise', () => {
    const profile = { displayName: 'Ana Souza', interests: ['futebol'], learningProfile: 'Com exemplos.' };
    const context = buildReviewTutorContext({
      ...review,
      question: { ...review.question, code: 'x'.repeat(TUTOR_CONTEXT_LIMITS.code * 2), explanation: 'e'.repeat(TUTOR_CONTEXT_LIMITS.explanation * 2) },
      options: ['o'.repeat(TUTOR_CONTEXT_LIMITS.option * 2), 'a'],
      profile,
    });
    expect(context).not.toContain('x'.repeat(TUTOR_CONTEXT_LIMITS.code));
    expect(context).not.toContain('e'.repeat(TUTOR_CONTEXT_LIMITS.explanation));
    expect(context).not.toContain('o'.repeat(TUTOR_CONTEXT_LIMITS.option));
    const exercisePart = buildTutorContext({ exercise, hintsShown: 0, code: '', result: null, profile });
    expect(context.endsWith(exercisePart.slice(exercisePart.indexOf('\n\n## Sobre a pessoa')))).toBe(true);
  });
});

describe('review tutor prompt', () => {
  it('reads code aloud, may explain the answer and stays stable', () => {
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('Ela já respondeu');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('linha por linha');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).toContain('Não use HTML');
    expect(TUTOR_REVIEW_SYSTEM_PROMPT).not.toMatch(/\$\{|Date|\d{4}-\d{2}-\d{2}/);
  });

  it('builds the text for the learner’s own agent', () => {
    const text = agentReviewHandoffText('CTX');
    expect(text).toMatch(/^Estou revisando uma pergunta no Lume/);
    expect(text).toMatch(/por que errei\/acertei\.\n\nCTX$/);
  });
});
