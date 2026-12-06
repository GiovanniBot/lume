import type { RunResult } from '@lume/core';
import { describe, expect, it } from 'vitest';
import { exerciseProgressText, exerciseStatusLabel, parsePrompt, runAnnouncement, runHeadline } from './exerciseText';

const base: RunResult = {
  status: 'done',
  error: null,
  tests: [
    { name: 'soma 1 e 2', passed: true, message: null },
    { name: 'soma negativos', passed: true, message: null },
  ],
  logs: [],
  logsTruncated: false,
  durationMs: 4,
};

describe('run text', () => {
  it('celebrates when every test passes', () => {
    expect(runHeadline(base)).toBe('Todos os 2 testes passaram!');
    expect(runAnnouncement(base)).toBe('Todos os 2 testes passaram! Exercício resolvido.');
    expect(runHeadline({ ...base, tests: [base.tests[0]!] })).toBe('O teste passou!');
  });

  it('points to the first failing test', () => {
    const failing = { ...base, tests: [base.tests[0]!, { name: 'soma negativos', passed: false, message: 'Esperado -3, recebido 3.' }] };
    expect(runHeadline(failing)).toBe('1 de 2 testes passando');
    expect(runAnnouncement(failing)).toBe('1 de 2 testes passando. Primeiro que falhou: soma negativos.');
  });

  it('reads the error when the code never reached the tests', () => {
    const syntax: RunResult = { ...base, status: 'syntax-error', error: 'Erro de sintaxe no seu código: Unexpected token (linha 2)' };
    expect(runAnnouncement(syntax)).toBe('Erro de sintaxe. Erro de sintaxe no seu código: Unexpected token (linha 2)');
    expect(runHeadline({ ...base, status: 'timeout', error: 'x' })).toBe('Tempo esgotado');
    expect(runHeadline({ ...base, status: 'load-error', error: 'x' })).toBe('Seu código não carregou');
  });
});

describe('exercise labels', () => {
  it('names the state and the last run', () => {
    const exercise = { passedAt: null, attempts: 0, code: null, tests: [{ name: 'a', code: '' }], lastPassed: null, lastTotal: null };
    expect(exerciseStatusLabel(exercise)).toBe('Novo');
    expect(exerciseStatusLabel({ ...exercise, attempts: 1 })).toBe('Em andamento');
    expect(exerciseStatusLabel({ ...exercise, passedAt: 'x' })).toBe('Resolvido');
    expect(exerciseProgressText(exercise)).toBe('1 teste');
    expect(exerciseProgressText({ ...exercise, tests: [...exercise.tests, ...exercise.tests], lastPassed: 1, lastTotal: 2 })).toBe('2 testes · última vez 1/2');
  });
});

describe('parsePrompt', () => {
  it('splits paragraphs, inline code and fenced blocks', () => {
    const prompt = 'Escreva `sum(a, b)`.\nDevolve a soma.\n\n```js\nsum(2, 3); // 5\n```\n\nUse `+`.';
    expect(parsePrompt(prompt)).toEqual([
      {
        kind: 'paragraph',
        parts: [
          { kind: 'text', text: 'Escreva ' },
          { kind: 'code', text: 'sum(a, b)' },
          { kind: 'text', text: '.\nDevolve a soma.' },
        ],
      },
      { kind: 'code', code: 'sum(2, 3); // 5' },
      { kind: 'paragraph', parts: [{ kind: 'text', text: 'Use ' }, { kind: 'code', text: '+' }, { kind: 'text', text: '.' }] },
    ]);
  });

  it('keeps an unclosed fence as code and HTML as text', () => {
    expect(parsePrompt('<b>oi</b>\n```\nlet x = 1;')).toEqual([
      { kind: 'paragraph', parts: [{ kind: 'text', text: '<b>oi</b>' }] },
      { kind: 'code', code: 'let x = 1;' },
    ]);
  });
});
