import { describe, expect, it } from 'vitest';
import { greeting, samplePackMessage, streakText } from './format';

describe('streakText', () => {
  it('invites a first review only when there is something to review', () => {
    expect(streakText(0, true)).toBe('Revise hoje para acender sua sequência.');
    expect(streakText(0, false)).toBe('Sua sequência começa na primeira revisão.');
  });

  it('counts the days of the streak', () => {
    expect(streakText(1, true)).toBe('1 dia de estudo.');
    expect(streakText(4, true)).toBe('4 dias seguidos estudando.');
  });
});

describe('greeting', () => {
  // 2026-12-06 in São Paulo (UTC-3).
  const at = (utcHour: number) => new Date(Date.UTC(2026, 11, 6, utcHour, 30));

  it('follows the time of day in the learner’s timezone', () => {
    expect(greeting(at(8), 'America/Sao_Paulo', '')).toBe('Bom dia'); // 05:30
    expect(greeting(at(14), 'America/Sao_Paulo', '')).toBe('Bom dia'); // 11:30
    expect(greeting(at(15), 'America/Sao_Paulo', '')).toBe('Boa tarde'); // 12:30
    expect(greeting(at(21), 'America/Sao_Paulo', '')).toBe('Boa noite'); // 18:30
    expect(greeting(at(7), 'America/Sao_Paulo', '')).toBe('Boa noite'); // 04:30
  });

  it('adds the first name when the profile has one', () => {
    expect(greeting(at(15), 'America/Sao_Paulo', '  Ana Clara Souza ')).toBe('Boa tarde, Ana');
  });

  it('falls back to the device clock for an unknown timezone', () => {
    expect(greeting(at(15), 'Nowhere/Unknown', '')).toMatch(/^(Bom dia|Boa tarde|Boa noite)$/);
  });
});

describe('samplePackMessage', () => {
  it('names the questions, the bases and the exercises that came in', () => {
    expect(samplePackMessage({ added: 19, lessons: 2, exercises: 2 })).toBe('Exemplos carregados: 19 perguntas, 2 bases e 2 exercícios de código.');
    expect(samplePackMessage({ added: 19, lessons: 1, exercises: 0 })).toBe('Exemplos carregados: 19 perguntas e 1 base.');
    expect(samplePackMessage({ added: 0, lessons: 0, exercises: 1 })).toBe('Exemplos carregados: 1 exercício de código.');
  });

  it('keeps the short line for questions only, and says when everything was already there', () => {
    expect(samplePackMessage({ added: 19, lessons: 0, exercises: 0 })).toBe('19 perguntas de exemplo carregadas.');
    expect(samplePackMessage({ added: 0, lessons: 0, exercises: 0 })).toBe('As perguntas de exemplo já estavam aqui.');
  });
});
