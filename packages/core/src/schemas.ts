import { z } from 'zod';
import { COUNT_LIMITS, LESSON_BODY_MIN, LIMITS, TEXT_LIMITS } from './limits';
import { isValidTimeZone } from './dates';
import { validateLessonDiagrams } from './lesson-diagram';
import { charLength, normalizeOption } from './text';
import { EXERCISE_LANGUAGES, JOURNAL_KINDS, LESSON_REASONS, TRACKS } from './types';

/** Trimmed text between `min` and `max` code points (the same rule as the SQL CHECKs). */
function text(max: number, min = 1) {
  return z
    .string()
    .trim()
    .refine((value) => charLength(value) >= min, { message: `Precisa de pelo menos ${min} caractere(s).` })
    .refine((value) => charLength(value) <= max, { message: `Use no máximo ${max} caracteres.` });
}

/** Global concepts use plain slugs; personal ones get a `.xxxxxx` suffix from the database. */
export const conceptIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*(\.[0-9a-f]{6})?$/, 'Identificador de conceito inválido.')
  .max(80);

export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use só letras minúsculas, números e hífens.')
  .min(2)
  .max(60);

/** Code keeps its indentation (no trim); blank code means "no code block". */
const optionalCode = z
  .string()
  .nullish()
  .transform((value) => (value?.trim() ? value : null))
  .refine((value) => value === null || charLength(value) <= TEXT_LIMITS.code, {
    message: `Use no máximo ${TEXT_LIMITS.code} caracteres.`,
  });

export const questionInputSchema = z
  .object({
    conceptId: conceptIdSchema,
    prompt: text(TEXT_LIMITS.prompt),
    code: optionalCode,
    correctAnswer: text(TEXT_LIMITS.answer),
    wrongAnswers: z
      .array(text(TEXT_LIMITS.answer))
      .min(COUNT_LIMITS.wrongAnswersMin)
      .max(COUNT_LIMITS.wrongAnswersMax),
    explanation: text(TEXT_LIMITS.explanation),
  })
  .superRefine((question, ctx) => {
    const correct = normalizeOption(question.correctAnswer);
    const seen = new Set<string>();
    question.wrongAnswers.forEach((answer, index) => {
      const normalized = normalizeOption(answer);
      if (normalized === correct) {
        ctx.addIssue({ code: 'custom', path: ['wrongAnswers', index], message: 'Igual à resposta certa.' });
      } else if (seen.has(normalized)) {
        ctx.addIssue({ code: 'custom', path: ['wrongAnswers', index], message: 'Alternativa repetida.' });
      }
      seen.add(normalized);
    });
  });
export type QuestionInput = z.infer<typeof questionInputSchema>;

export const trackSchema = z.enum(TRACKS);

/**
 * A personal concept. Packs written before tracks existed carry `area` instead of `track`; every old area
 * is a track with the same id, so it is read as the track.
 */
export const conceptInputSchema = z.preprocess(
  (value) => {
    if (value && typeof value === 'object' && !('track' in value) && 'area' in value) {
      const { area, ...rest } = value as { area: unknown };
      return { ...rest, track: area };
    }
    return value;
  },
  z.object({
    slug: slugSchema,
    track: trackSchema,
    title: text(TEXT_LIMITS.conceptTitle),
    summary: text(TEXT_LIMITS.conceptSummary),
    prerequisites: z.array(conceptIdSchema).max(COUNT_LIMITS.prerequisitesMax).default([]),
  }),
);
export type ConceptInput = z.infer<typeof conceptInputSchema>;

/** Code keeps its indentation (no trim), but may not be blank. */
function requiredCode(max: number) {
  return z
    .string()
    .refine((value) => value.trim() !== '', { message: 'Precisa de código.' })
    .refine((value) => charLength(value) <= max, { message: `Use no máximo ${max} caracteres.` });
}

export const exerciseTestSchema = z.strictObject({
  name: text(TEXT_LIMITS.exerciseTestName),
  code: requiredCode(TEXT_LIMITS.exerciseTestCode),
});

/**
 * A coding exercise as the agent writes it. Strict: unknown fields are refused, so a `solution`
 * (or anything else Lume does not keep) is never silently accepted.
 */
export const exerciseInputSchema = z.strictObject({
  conceptId: conceptIdSchema,
  language: z.enum(EXERCISE_LANGUAGES).default('javascript'),
  title: text(TEXT_LIMITS.exerciseTitle),
  prompt: text(TEXT_LIMITS.exercisePrompt),
  starterCode: z
    .string()
    .default('')
    .refine((value) => charLength(value) <= TEXT_LIMITS.starterCode, {
      message: `Use no máximo ${TEXT_LIMITS.starterCode} caracteres.`,
    }),
  tests: z.array(exerciseTestSchema).min(COUNT_LIMITS.exerciseTestsMin).max(COUNT_LIMITS.exerciseTestsMax),
  hints: z.array(text(TEXT_LIMITS.exerciseHint)).max(COUNT_LIMITS.exerciseHintsMax).default([]),
});
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;

/** A run of an exercise's tests, as the app saves it. */
export const exerciseRunSchema = z
  .object({
    exerciseId: z.string().min(1),
    code: z.string().refine((value) => charLength(value) <= TEXT_LIMITS.exerciseCode, {
      message: `Seu código passou de ${TEXT_LIMITS.exerciseCode} caracteres.`,
    }),
    passed: z.number().int().min(0),
    total: z.number().int().min(COUNT_LIMITS.exerciseTestsMin).max(COUNT_LIMITS.exerciseTestsMax),
  })
  .refine((run) => run.passed <= run.total, { message: 'Mais testes passaram do que existem.', path: ['passed'] });
export type ExerciseRun = z.infer<typeof exerciseRunSchema>;

/** In a pack, an exercise may also carry the id and creation time the local MCP server keeps; import ignores them. */
export const packExerciseSchema = exerciseInputSchema.extend({
  id: z.string().max(100).optional(),
  createdAt: z.string().max(40).nullish(),
});

/**
 * A lesson as the agent writes it: one concept, a title and the text. Strict, like exercises: unknown fields are
 * refused. The body keeps the light markup described on `Lesson`, and its diagram (if any) follows the rules of
 * `validateLessonDiagrams` (checked on the field, so the pack and file schemas that extend this one keep it).
 */
export const lessonInputSchema = z.strictObject({
  conceptId: conceptIdSchema,
  title: text(TEXT_LIMITS.lessonTitle),
  body: text(TEXT_LIMITS.lessonBody, LESSON_BODY_MIN).superRefine((body, ctx) => {
    for (const message of validateLessonDiagrams(body)) ctx.addIssue({ code: 'custom', message });
  }),
  reason: z.enum(LESSON_REASONS).default('path'),
});
export type LessonInput = z.infer<typeof lessonInputSchema>;

/** In a pack, a lesson may also carry the id and creation time the local MCP server keeps; import ignores them. */
export const packLessonSchema = lessonInputSchema.extend({
  id: z.string().max(100).optional(),
  createdAt: z.string().max(40).nullish(),
});

/**
 * A question pack: the file exchanged by "importar / exportar pacote" in local mode.
 * Personal concepts travel with the questions, exercises and lessons that use them.
 */
export const questionPackSchema = z
  .object({
    format: z.literal('lume-pack'),
    version: z.literal(1),
    concepts: z.array(conceptInputSchema).max(LIMITS.personalConceptsPerUser).default([]),
    questions: z.array(questionInputSchema).max(LIMITS.activeQuestionsPerUser).default([]),
    exercises: z.array(packExerciseSchema).max(LIMITS.activeExercisesPerUser).default([]),
    lessons: z.array(packLessonSchema).max(LIMITS.activeLessonsPerUser).default([]),
  })
  .refine((pack) => pack.questions.length > 0 || pack.exercises.length > 0 || pack.lessons.length > 0, {
    message: 'O pacote não tem perguntas, exercícios nem lições.',
    path: ['questions'],
  });
export type QuestionPack = z.infer<typeof questionPackSchema>;

export const journalEntryInputSchema = z.object({
  conceptId: conceptIdSchema.nullish().transform((value) => value ?? null),
  kind: z.enum(JOURNAL_KINDS),
  text: text(TEXT_LIMITS.journalText),
  learnerWords: z.boolean().default(false),
});
export type JournalEntryInput = z.infer<typeof journalEntryInputSchema>;

/** The learner's comment on a note: trimmed, and blank means none. */
export const noteCommentSchema = z
  .string()
  .nullish()
  .transform((value) => (value?.trim() ? value.trim() : null))
  .refine((value) => value === null || charLength(value) <= TEXT_LIMITS.noteComment, {
    message: `Use no máximo ${TEXT_LIMITS.noteComment} caracteres.`,
  });

/**
 * A note as the app saves it: the passage the learner selected in a base (`quote`), where it starts in the lesson's
 * text (see `Note`) and an optional comment. Mirrors the CHECKs of public.notes.
 */
export const noteInputSchema = z
  .object({
    conceptId: conceptIdSchema,
    lessonId: z.string().min(1).max(100).nullable(),
    lessonTitle: text(TEXT_LIMITS.lessonTitle, 0),
    quote: text(TEXT_LIMITS.noteQuote),
    comment: noteCommentSchema,
    block: z.number().int().min(0),
    startOffset: z.number().int().min(0),
    endOffset: z.number().int().min(1),
  })
  .refine((note) => note.endOffset > note.startOffset, { message: 'Trecho vazio.', path: ['endOffset'] });
export type NoteInput = z.input<typeof noteInputSchema>;

export const profileUpdateSchema = z
  .object({
    displayName: text(TEXT_LIMITS.displayName, 0),
    learningProfile: text(TEXT_LIMITS.learningProfile, 0),
    interests: z.array(text(TEXT_LIMITS.interest)).max(COUNT_LIMITS.interestsMax),
    dailyGoal: z.number().int().min(COUNT_LIMITS.dailyGoalMin).max(COUNT_LIMITS.dailyGoalMax),
    reminderTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:MM.')
      .nullable(),
    timezone: z.string().refine(isValidTimeZone, 'Fuso horário desconhecido.'),
    studyTracks: z
      .array(trackSchema)
      .max(TRACKS.length)
      .transform((tracks) => TRACKS.filter((track) => tracks.includes(track))),
  })
  .partial();
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
