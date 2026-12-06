import { describe, expect, it } from 'vitest';
import type { RunResult } from './exercise-protocol';
import {
  agentAskText,
  agentHandoffText,
  buildTutorContext,
  buildTutorTurns,
  TUTOR_CONTEXT_LIMITS,
  TUTOR_HISTORY_SENT,
  TUTOR_SYSTEM_PROMPT,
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
