import { LIMITS, PERSONAL_CHAPTER } from '@lume/core';
import { CONCEPT_CATALOG } from '@lume/core/catalog';
import { vi } from 'vitest';
import type { AgentConcept, AgentContext, AgentExercise, AgentLesson, Backend } from '../src/backend';

/** A slice of the real catalog: three JavaScript concepts over two chapters, two of React, one of web. */
const sample = [
  ...CONCEPT_CATALOG.filter((concept) => concept.track === 'js').slice(0, 2),
  CONCEPT_CATALOG.find((concept) => concept.id === 'js-closures')!,
  ...CONCEPT_CATALOG.filter((concept) => concept.track === 'react').slice(0, 2),
  CONCEPT_CATALOG.find((concept) => concept.track === 'web')!,
];

export const concepts: AgentConcept[] = sample.map((concept, index) => ({
  id: concept.id,
  track: concept.track,
  chapter: concept.chapter,
  depth: concept.depth,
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
concepts.push({
  id: 'js-minha-ideia.abc123',
  track: 'js',
  chapter: PERSONAL_CHAPTER,
  depth: null,
  title: 'Minha ideia',
  summary: 'Um conceito que a pessoa criou.',
  personal: true,
  prerequisites: [],
  activeQuestions: 0,
  box: null,
  dueOn: null,
  correctCount: 0,
  wrongCount: 0,
});

export const context: AgentContext = {
  profile: {
    displayName: 'Ana',
    learningProfile: 'Gosta de exemplos com futebol.',
    interests: ['futebol'],
    dailyGoal: 10,
    timezone: 'America/Sao_Paulo',
    studyTracks: ['js'],
  },
  concepts,
  recentMistakes: [
    { conceptId: concepts[0]!.id, prompt: 'O que imprime?', correctAnswer: '7', chosenAnswer: '3', dontKnow: false, answeredAt: '2026-12-04T10:00:00Z' },
  ],
  journal: [
    { id: 'j1', conceptId: null, kind: 'analogy', text: 'Closure é uma mochila.', learnerWords: true, createdAt: '2026-12-03T10:00:00Z' },
  ],
  exercises: [
    { conceptId: 'js-closures', total: 3, solved: 1, attempted: 1, notStarted: 1, lastPassed: 2, lastTotal: 4, lastRunAt: '2026-12-04T10:00:00Z' },
  ],
  path: [
    { conceptId: concepts[0]!.id, hasLesson: true, lessonRead: true, exercises: 0, exercisesSolved: 0, placedAt: '2026-12-01T10:00:00Z' },
    { conceptId: 'js-closures', hasLesson: false, lessonRead: false, exercises: 3, exercisesSolved: 1, placedAt: '2026-12-02T10:00:00Z' },
  ],
  reinforcement: [
    {
      conceptId: concepts[0]!.id,
      wrongCount: 2,
      dontKnowCount: 0,
      lastWrongAt: '2026-12-04T10:00:00Z',
      topWrongAnswers: ['3', 'x'.repeat(100)],
      lessonCreatedAt: '2026-12-01T10:00:00Z',
      lessonReason: 'path',
      openExercises: 0,
    },
  ],
  notes: [
    {
      conceptId: concepts[0]!.id,
      lessonTitle: 'A base',
      quote: 'y'.repeat(101),
      comment: 'Não entendi\npor que isso.',
      createdAt: '2026-12-05T10:00:00Z',
    },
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
    listExercises: vi.fn(async (): Promise<AgentExercise[]> => [storedExercise]),
    createExercises: vi.fn(async (exercises: unknown[]) => exercises.map((_, i) => `ex-${i + 1}`)),
    retireExercise: vi.fn(async () => {}),
    listLessons: vi.fn(async (conceptId?: string): Promise<AgentLesson[]> => [{ ...storedLesson, body: conceptId ? storedLesson.body : null }]),
    createLesson: vi.fn(async () => 'l-new'),
    retireLesson: vi.fn(async () => {}),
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

export const validExercise = {
  conceptId: 'js-closures',
  title: 'Contador com closure',
  prompt: 'Escreva `makeCounter()`, que devolve uma função; cada chamada dela devolve o próximo número, começando em 1.',
  starterCode: 'function makeCounter() {\n  // your code here\n}\n',
  tests: [
    { name: 'a primeira chamada devolve 1', code: 'const next = makeCounter();\nexpect(next()).toBe(1);' },
    { name: 'cada contador conta sozinho', code: 'const a = makeCounter();\nconst b = makeCounter();\na();\nexpect(b()).toBe(1);' },
  ],
  hints: ['Guarde o número numa variável fora da função que você devolve.'],
};

export const storedExercise: AgentExercise = {
  ...validExercise,
  language: 'javascript',
  id: 'ex-1',
  createdAt: '2026-12-01T10:00:00Z',
  code: 'function makeCounter() {\n  let n = 0;\n  return () => n;\n}',
  attempts: 2,
  passedAt: null,
  lastRunAt: '2026-12-04T10:00:00Z',
  lastPassed: 1,
  lastTotal: 2,
};

export const validLesson = {
  conceptId: 'js-closures',
  title: 'Closures: a mochila da função',
  body: 'Uma closure é uma função que lembra as variáveis do lugar onde nasceu. '.repeat(4).trim(),
};

export const storedLesson: AgentLesson = {
  ...validLesson,
  id: 'l-1',
  bodyLength: validLesson.body.length,
  reason: 'path',
  createdAt: '2026-12-01T10:00:00Z',
  readAt: null,
};
