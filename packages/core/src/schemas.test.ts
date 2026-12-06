import { describe, expect, it } from 'vitest';
import { COUNT_LIMITS, LIMITS, TEXT_LIMITS } from './limits';
import {
  conceptInputSchema,
  journalEntryInputSchema,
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
