import { z } from 'zod';
import { COUNT_LIMITS, LIMITS, TEXT_LIMITS } from './limits';
import { isValidTimeZone } from './dates';
import { charLength, normalizeOption } from './text';
import { JOURNAL_KINDS, TRACKS } from './types';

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

/**
 * A question pack: the file exchanged by "importar / exportar pacote" in local mode.
 * Personal concepts travel with the questions that use them.
 */
export const questionPackSchema = z.object({
  format: z.literal('lume-pack'),
  version: z.literal(1),
  concepts: z.array(conceptInputSchema).max(LIMITS.personalConceptsPerUser).default([]),
  questions: z.array(questionInputSchema).min(1).max(LIMITS.activeQuestionsPerUser),
});
export type QuestionPack = z.infer<typeof questionPackSchema>;

export const journalEntryInputSchema = z.object({
  conceptId: conceptIdSchema.nullish().transform((value) => value ?? null),
  kind: z.enum(JOURNAL_KINDS),
  text: text(TEXT_LIMITS.journalText),
  learnerWords: z.boolean().default(false),
});
export type JournalEntryInput = z.infer<typeof journalEntryInputSchema>;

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
