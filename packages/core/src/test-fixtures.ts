import type { Concept, Mastery, Question } from './types';

/** Small builders shared by the core tests. Not exported from the package. */
export function concept(id: string, position = 1): Concept {
  return { id, ownerId: null, track: 'js', chapter: 'functions', title: id, summary: '', depth: 'essential', position, prerequisites: [] };
}

export function question(id: string, conceptId: string, overrides: Partial<Question> = {}): Question {
  return {
    id,
    userId: 'u1',
    conceptId,
    prompt: `Pergunta ${id}`,
    code: null,
    correctAnswer: 'certa',
    wrongAnswers: ['e1', 'e2', 'e3', 'e4'],
    explanation: 'Porque sim.',
    source: 'agent',
    createdAt: '2026-01-01T00:00:00Z',
    retiredAt: null,
    ...overrides,
  };
}

export function mastery(conceptId: string, overrides: Partial<Mastery> = {}): Mastery {
  return {
    userId: 'u1',
    conceptId,
    box: 0,
    dueOn: '2026-01-01',
    correctCount: 0,
    wrongCount: 0,
    lastQuestionId: null,
    lastReviewedAt: null,
    ...overrides,
  };
}
