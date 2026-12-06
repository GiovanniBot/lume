import { CONCEPT_CATALOG, LIMITS } from '@lume/core';
import { vi } from 'vitest';
import type { AgentConcept, AgentContext, Backend } from '../src/backend';

export const concepts: AgentConcept[] = CONCEPT_CATALOG.slice(0, 3).map((concept, index) => ({
  id: concept.id,
  area: concept.area,
  title: concept.title,
  summary: concept.summary,
  personal: false,
  prerequisites: [...concept.prerequisites],
  activeQuestions: index === 0 ? 3 : 0,
  box: index === 0 ? 2 : null,
  dueOn: index === 0 ? '2026-12-08' : null,
  correctCount: index === 0 ? 4 : 0,
  wrongCount: index === 0 ? 1 : 0,
}));

export const context: AgentContext = {
  profile: { displayName: 'Ana', learningProfile: 'Gosta de exemplos com futebol.', interests: ['futebol'], dailyGoal: 10, timezone: 'America/Sao_Paulo' },
  concepts,
  recentMistakes: [
    { conceptId: concepts[0]!.id, prompt: 'O que imprime?', correctAnswer: '7', chosenAnswer: '3', answeredAt: '2026-12-04T10:00:00Z' },
  ],
  journal: [
    { id: 'j1', conceptId: null, kind: 'analogy', text: 'Closure é uma mochila.', learnerWords: true, createdAt: '2026-12-03T10:00:00Z' },
  ],
  limits: { ...LIMITS },
};

/** A backend that records calls and answers with fixed data. */
export function fakeBackend(mode: 'cloud' | 'local' = 'cloud') {
  return {
    mode,
    getContext: vi.fn(async () => context),
    listConcepts: vi.fn(async () => concepts),
    listQuestions: vi.fn(async () => []),
    createQuestions: vi.fn(async (questions: unknown[]) => questions.map((_, i) => `id-${i + 1}`)),
    retireQuestion: vi.fn(async () => {}),
    addConcept: vi.fn(async (concept: { slug: string }) => `${concept.slug}.abc123`),
    addJournal: vi.fn(async () => 'j-new'),
    updateProfile: vi.fn(async () => {}),
  } satisfies Backend;
}

export const validQuestion = {
  conceptId: 'js-closures',
  prompt: 'O que este código imprime?',
  code: 'let x = 1;\nconst f = () => x;\nx = 2;\nconsole.log(f());',
  correctAnswer: '2',
  wrongAnswers: ['1', 'undefined', 'ReferenceError', 'null', 'NaN', '3', '"2"', 'TypeError'],
  explanation: 'A função lê x quando roda, e nessa hora x já vale 2.',
};
