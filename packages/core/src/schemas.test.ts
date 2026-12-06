import { describe, expect, it } from 'vitest';
import { COUNT_LIMITS, LESSON_BODY_MIN, LIMITS, TEXT_LIMITS } from './limits';
import {
  conceptInputSchema,
  exerciseInputSchema,
  exerciseRunSchema,
  journalEntryInputSchema,
  lessonInputSchema,
  noteInputSchema,
  profileUpdateSchema,
  questionInputSchema,
  questionPackSchema,
} from './schemas';

const validQuestion = {
  conceptId: 'js-closures',
  prompt: 'O que este código imprime?',
  code: 'const f = () => x;\nlet x = 1;\nconsole.log(f());',
  correctAnswer: '1',
  wrongAnswers: ['undefined', 'ReferenceError', 'null', 'NaN'],
  explanation: 'Quando f roda, x já foi inicializado.',
};

const repeat = (length: number) => 'a'.repeat(length);

describe('questionInputSchema', () => {
  it('accepts a valid question', () => {
    expect(questionInputSchema.parse(validQuestion)).toEqual(validQuestion);
  });

  it('turns blank code into null and keeps indentation otherwise', () => {
    expect(questionInputSchema.parse({ ...validQuestion, code: '   ' }).code).toBeNull();
    expect(questionInputSchema.parse({ ...validQuestion, code: undefined }).code).toBeNull();
    expect(questionInputSchema.parse({ ...validQuestion, code: '  if (x) {\n  }' }).code).toBe('  if (x) {\n  }');
  });

  it.each([
    ['prompt', TEXT_LIMITS.prompt],
    ['correctAnswer', TEXT_LIMITS.answer],
    ['explanation', TEXT_LIMITS.explanation],
    ['code', TEXT_LIMITS.code],
  ] as const)('limits %s to %i characters', (field, max) => {
    expect(questionInputSchema.safeParse({ ...validQuestion, [field]: repeat(max) }).success).toBe(true);
    expect(questionInputSchema.safeParse({ ...validQuestion, [field]: repeat(max + 1) }).success).toBe(false);
  });

  it('counts an emoji as one character, like Postgres', () => {
    const prompt = '🔥'.repeat(TEXT_LIMITS.prompt);
    expect(questionInputSchema.safeParse({ ...validQuestion, prompt }).success).toBe(true);
  });

  it('rejects empty required text', () => {
    expect(questionInputSchema.safeParse({ ...validQuestion, prompt: '   ' }).success).toBe(false);
  });

  it('requires between 4 and 12 wrong answers', () => {
    const wrong = (n: number) => Array.from({ length: n }, (_, i) => `errada ${i}`);
    expect(questionInputSchema.safeParse({ ...validQuestion, wrongAnswers: wrong(3) }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...validQuestion, wrongAnswers: wrong(4) }).success).toBe(true);
    expect(questionInputSchema.safeParse({ ...validQuestion, wrongAnswers: wrong(12) }).success).toBe(true);
    expect(questionInputSchema.safeParse({ ...validQuestion, wrongAnswers: wrong(13) }).success).toBe(false);
  });

  it('limits each wrong answer to the answer length', () => {
    const wrongAnswers = ['a', 'b', 'c', repeat(TEXT_LIMITS.answer + 1)];
    expect(questionInputSchema.safeParse({ ...validQuestion, wrongAnswers }).success).toBe(false);
  });

  it('rejects repeated wrong answers, ignoring case and spaces', () => {
    const result = questionInputSchema.safeParse({ ...validQuestion, wrongAnswers: ['a', 'b', 'c', ' A '] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['wrongAnswers', 3]);
  });

  it('rejects a wrong answer equal to the correct one', () => {
    const result = questionInputSchema.safeParse({ ...validQuestion, wrongAnswers: ['a', 'b', 'c', '1'] });
    expect(result.success).toBe(false);
  });

  it('rejects malformed concept ids', () => {
    expect(questionInputSchema.safeParse({ ...validQuestion, conceptId: 'JS Closures' }).success).toBe(false);
    expect(questionInputSchema.safeParse({ ...validQuestion, conceptId: 'meu-conceito.a1b2c3' }).success).toBe(true);
  });
});

describe('questionPackSchema', () => {
  const pack = { format: 'lume-pack', version: 1, questions: [validQuestion] };

  it('accepts a pack and defaults concepts to an empty list', () => {
    expect(questionPackSchema.parse(pack).concepts).toEqual([]);
  });

  it('rejects other formats, versions and empty packs', () => {
    expect(questionPackSchema.safeParse({ ...pack, format: 'anki' }).success).toBe(false);
    expect(questionPackSchema.safeParse({ ...pack, version: 2 }).success).toBe(false);
    expect(questionPackSchema.safeParse({ ...pack, questions: [] }).success).toBe(false);
  });

  it('caps the pack at the per-learner question limit', () => {
    const questions = Array.from({ length: LIMITS.activeQuestionsPerUser + 1 }, () => validQuestion);
    expect(questionPackSchema.safeParse({ ...pack, questions }).success).toBe(false);
  });
});

describe('conceptInputSchema', () => {
  const concept = { slug: 'closures-na-cozinha', track: 'js', title: 'Closures na cozinha', summary: 'Uma analogia.' };

  it('accepts a personal concept', () => {
    expect(conceptInputSchema.parse(concept).prerequisites).toEqual([]);
  });

  it('reads the legacy area of older packs as the track', () => {
    const legacy = { slug: concept.slug, title: concept.title, summary: concept.summary };
    expect(conceptInputSchema.parse({ ...legacy, area: 'craft' })).toMatchObject({ track: 'craft' });
    expect(conceptInputSchema.parse({ ...legacy, area: 'web' })).not.toHaveProperty('area');
  });

  it('validates slug, track and lengths', () => {
    expect(conceptInputSchema.safeParse({ ...concept, slug: 'Com Espaço' }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ ...concept, slug: 'com.ponto' }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ ...concept, track: 'python' }).success).toBe(false);
    expect(conceptInputSchema.safeParse({ ...concept, title: repeat(TEXT_LIMITS.conceptTitle + 1) }).success).toBe(false);
    const prerequisites = Array.from({ length: COUNT_LIMITS.prerequisitesMax + 1 }, (_, i) => `p${i}`);
    expect(conceptInputSchema.safeParse({ ...concept, prerequisites }).success).toBe(false);
  });
});

describe('journalEntryInputSchema', () => {
  it('accepts an entry without a concept', () => {
    expect(journalEntryInputSchema.parse({ kind: 'analogy', text: 'Closure é uma mochila.' })).toEqual({
      conceptId: null,
      kind: 'analogy',
      text: 'Closure é uma mochila.',
      learnerWords: false,
    });
  });

  it('limits kind and text', () => {
    expect(journalEntryInputSchema.safeParse({ kind: 'diary', text: 'x' }).success).toBe(false);
    expect(journalEntryInputSchema.safeParse({ kind: 'insight', text: repeat(TEXT_LIMITS.journalText + 1) }).success).toBe(
      false,
    );
  });
});

describe('noteInputSchema', () => {
  const validNote = {
    conceptId: 'js-closures',
    lessonId: 'l-1',
    lessonTitle: 'Closures: a mochila da função',
    quote: '  uma função que lembra  ',
    comment: '   ',
    block: 2,
    startOffset: 10,
    endOffset: 31,
  };

  it('trims the quote and turns a blank comment into none', () => {
    expect(noteInputSchema.parse(validNote)).toEqual({ ...validNote, quote: 'uma função que lembra', comment: null });
    expect(noteInputSchema.parse({ ...validNote, comment: ' Por que lembra? ' }).comment).toBe('Por que lembra?');
    expect(noteInputSchema.parse({ ...validNote, comment: undefined }).comment).toBeNull();
  });

  it('limits the quote, the comment and the anchor', () => {
    expect(noteInputSchema.safeParse({ ...validNote, quote: ' ' }).success).toBe(false);
    expect(noteInputSchema.safeParse({ ...validNote, quote: repeat(TEXT_LIMITS.noteQuote) }).success).toBe(true);
    expect(noteInputSchema.safeParse({ ...validNote, quote: repeat(TEXT_LIMITS.noteQuote + 1) }).success).toBe(false);
    expect(noteInputSchema.safeParse({ ...validNote, comment: repeat(TEXT_LIMITS.noteComment + 1) }).success).toBe(false);
    expect(noteInputSchema.safeParse({ ...validNote, block: -1 }).success).toBe(false);
    expect(noteInputSchema.safeParse({ ...validNote, endOffset: 10 }).success).toBe(false);
    expect(noteInputSchema.safeParse({ ...validNote, startOffset: 1.5 }).success).toBe(false);
  });
});

describe('profileUpdateSchema', () => {
  it('accepts a partial update', () => {
    expect(profileUpdateSchema.parse({ dailyGoal: 12 })).toEqual({ dailyGoal: 12 });
  });

  it('allows an empty name and a cleared reminder', () => {
    expect(profileUpdateSchema.parse({ displayName: '  ', reminderTime: null })).toEqual({
      displayName: '',
      reminderTime: null,
    });
  });

  it('keeps the daily goal between 3 and 20', () => {
    expect(profileUpdateSchema.safeParse({ dailyGoal: 2 }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ dailyGoal: 21 }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ dailyGoal: 5.5 }).success).toBe(false);
  });

  it('validates reminder time, timezone and interests', () => {
    expect(profileUpdateSchema.safeParse({ reminderTime: '24:00' }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ reminderTime: '07:30' }).success).toBe(true);
    expect(profileUpdateSchema.safeParse({ timezone: 'Lua/Cratera' }).success).toBe(false);
    const interests = Array.from({ length: COUNT_LIMITS.interestsMax + 1 }, (_, i) => `tema ${i}`);
    expect(profileUpdateSchema.safeParse({ interests }).success).toBe(false);
    expect(profileUpdateSchema.safeParse({ interests: [repeat(TEXT_LIMITS.interest + 1)] }).success).toBe(false);
  });

  it('keeps known study tracks once each, in map order', () => {
    expect(profileUpdateSchema.parse({ studyTracks: ['react', 'web', 'react'] })).toEqual({ studyTracks: ['web', 'react'] });
    expect(profileUpdateSchema.parse({ studyTracks: [] })).toEqual({ studyTracks: [] });
    expect(profileUpdateSchema.safeParse({ studyTracks: ['python'] }).success).toBe(false);
  });

  it('limits the learning profile', () => {
    expect(profileUpdateSchema.safeParse({ learningProfile: repeat(TEXT_LIMITS.learningProfile + 1) }).success).toBe(false);
  });
});

describe('exerciseInputSchema', () => {
  const valid = {
    conceptId: 'js-functions',
    title: 'Soma de dois números',
    prompt: 'Escreva `soma(a, b)`, que devolve a soma.',
    starterCode: 'function soma(a, b) {\n  // seu código\n}',
    tests: [{ name: 'soma dois positivos', code: 'expect(soma(2, 3)).toBe(5);' }],
    hints: ['Use o operador +.'],
  };

  it('accepts a valid exercise, defaulting the language and the hints', () => {
    expect(exerciseInputSchema.parse(valid)).toEqual({ ...valid, language: 'javascript' });
    const withoutHints = { ...valid, hints: undefined };
    expect(exerciseInputSchema.parse(withoutHints).hints).toEqual([]);
  });

  it('keeps the indentation of code', () => {
    const parsed = exerciseInputSchema.parse({ ...valid, tests: [{ name: 'x', code: '  expect(1).toBe(1);\n' }] });
    expect(parsed.tests[0]!.code).toBe('  expect(1).toBe(1);\n');
  });

  it('refuses unknown fields, so a solution is never accepted', () => {
    const result = exerciseInputSchema.safeParse({ ...valid, solution: 'function soma(a, b) { return a + b; }' });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.code).toBe('unrecognized_keys');
    expect(exerciseInputSchema.safeParse({ ...valid, tests: [{ ...valid.tests[0], expected: 5 }] }).success).toBe(false);
  });

  it(`needs ${COUNT_LIMITS.exerciseTestsMin} to ${COUNT_LIMITS.exerciseTestsMax} tests and at most ${COUNT_LIMITS.exerciseHintsMax} hints`, () => {
    const tests = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `t${i}`, code: 'expect(1).toBe(1);' }));
    expect(exerciseInputSchema.safeParse({ ...valid, tests: [] }).success).toBe(false);
    expect(exerciseInputSchema.safeParse({ ...valid, tests: tests(20) }).success).toBe(true);
    expect(exerciseInputSchema.safeParse({ ...valid, tests: tests(21) }).success).toBe(false);
    expect(exerciseInputSchema.safeParse({ ...valid, hints: ['a', 'b', 'c', 'd'] }).success).toBe(false);
  });

  it.each([
    ['title', TEXT_LIMITS.exerciseTitle],
    ['prompt', TEXT_LIMITS.exercisePrompt],
    ['starterCode', TEXT_LIMITS.starterCode],
  ] as const)('limits %s to %i characters', (field, max) => {
    expect(exerciseInputSchema.safeParse({ ...valid, [field]: repeat(max) }).success).toBe(true);
    expect(exerciseInputSchema.safeParse({ ...valid, [field]: repeat(max + 1) }).success).toBe(false);
  });

  it('limits test names, test code and hints, and refuses blank ones', () => {
    const test = (name: string, code: string) => ({ ...valid, tests: [{ name, code }] });
    expect(exerciseInputSchema.safeParse(test(repeat(TEXT_LIMITS.exerciseTestName + 1), 'x')).success).toBe(false);
    expect(exerciseInputSchema.safeParse(test('ok', repeat(TEXT_LIMITS.exerciseTestCode + 1))).success).toBe(false);
    expect(exerciseInputSchema.safeParse(test('ok', '   ')).success).toBe(false);
    expect(exerciseInputSchema.safeParse(test('  ', 'x')).success).toBe(false);
    expect(exerciseInputSchema.safeParse({ ...valid, hints: [repeat(TEXT_LIMITS.exerciseHint + 1)] }).success).toBe(false);
  });

  it('only knows JavaScript for now', () => {
    expect(exerciseInputSchema.safeParse({ ...valid, language: 'python' }).success).toBe(false);
  });
});

describe('exerciseRunSchema', () => {
  it('checks the counts and the size of the code', () => {
    expect(exerciseRunSchema.safeParse({ exerciseId: 'e', code: 'x', passed: 2, total: 3 }).success).toBe(true);
    expect(exerciseRunSchema.safeParse({ exerciseId: 'e', code: 'x', passed: 4, total: 3 }).success).toBe(false);
    expect(exerciseRunSchema.safeParse({ exerciseId: 'e', code: repeat(TEXT_LIMITS.exerciseCode + 1), passed: 0, total: 1 }).success).toBe(false);
  });
});

describe('questionPackSchema with exercises', () => {
  it('accepts a pack with only exercises, and caps them', () => {
    const exercise = {
      conceptId: 'js-functions',
      title: 'Soma',
      prompt: 'Escreva soma.',
      tests: [{ name: 'soma', code: 'expect(soma(1, 2)).toBe(3);' }],
    };
    const pack = { format: 'lume-pack', version: 1, exercises: [exercise] };
    expect(questionPackSchema.parse(pack).questions).toEqual([]);
    const tooMany = Array.from({ length: LIMITS.activeExercisesPerUser + 1 }, () => exercise);
    expect(questionPackSchema.safeParse({ ...pack, exercises: tooMany }).success).toBe(false);
  });
});

describe('lessonInputSchema', () => {
  const valid = { conceptId: 'js-closures', title: 'Closures: a mochila da função', body: 'Uma função lembra. '.repeat(15) };

  it('accepts a valid lesson, trimmed, for the path unless it says otherwise', () => {
    expect(lessonInputSchema.parse({ ...valid, title: '  Closures  ' })).toEqual({ ...valid, title: 'Closures', body: valid.body.trim(), reason: 'path' });
    expect(lessonInputSchema.parse({ ...valid, reason: 'reinforcement' }).reason).toBe('reinforcement');
    expect(lessonInputSchema.safeParse({ ...valid, reason: 'reforco' }).success).toBe(false);
  });

  it(`needs ${LESSON_BODY_MIN} to ${TEXT_LIMITS.lessonBody} characters of text and a title up to ${TEXT_LIMITS.lessonTitle}`, () => {
    expect(lessonInputSchema.safeParse({ ...valid, body: repeat(LESSON_BODY_MIN) }).success).toBe(true);
    expect(lessonInputSchema.safeParse({ ...valid, body: repeat(LESSON_BODY_MIN - 1) }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...valid, body: `  ${repeat(LESSON_BODY_MIN - 1)}  ` }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...valid, body: repeat(TEXT_LIMITS.lessonBody) }).success).toBe(true);
    expect(lessonInputSchema.safeParse({ ...valid, body: repeat(TEXT_LIMITS.lessonBody + 1) }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...valid, title: repeat(TEXT_LIMITS.lessonTitle + 1) }).success).toBe(false);
    expect(lessonInputSchema.safeParse({ ...valid, title: ' ' }).success).toBe(false);
  });

  it('refuses unknown fields', () => {
    const result = lessonInputSchema.safeParse({ ...valid, solution: 'x' });
    expect(result.success).toBe(false);
    expect(result.error!.issues[0]!.code).toBe('unrecognized_keys');
  });

  it('travels in a pack, alone or with the rest, and is capped', () => {
    const pack = { format: 'lume-pack', version: 1, lessons: [{ ...valid, id: 'l1', createdAt: '2026-12-01T10:00:00Z' }] };
    expect(questionPackSchema.parse(pack).lessons).toHaveLength(1);
    expect(questionPackSchema.parse({ format: 'lume-pack', version: 1, questions: [validQuestion] }).lessons).toEqual([]);
    const tooMany = Array.from({ length: LIMITS.activeLessonsPerUser + 1 }, () => valid);
    expect(questionPackSchema.safeParse({ ...pack, lessons: tooMany }).success).toBe(false);
    expect(questionPackSchema.safeParse({ format: 'lume-pack', version: 1 }).success).toBe(false);
  });
});
