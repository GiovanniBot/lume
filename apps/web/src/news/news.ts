import type { Concept, Exercise, Question, Timestamp } from '@lume/core';
import type { SeenRecord } from './seenStore';

/** On the first visit (nothing seen yet on this device), what was created in the last 3 days counts as new. */
export const FIRST_VISIT_WINDOW_DAYS = 3;

/** Concept chips shown on the card before "+N". */
export const NEWS_CHIPS_SHOWN = 4;

/** What the learner's agent sent since the learner last saw it on this device. */
export interface News {
  /** Active questions, oldest first. */
  questions: Question[];
  /** Active exercises nobody started yet, oldest first. */
  exercises: Exercise[];
  /** Concepts of the new questions, the one with the most new questions first (the card's chips). */
  questionConceptIds: string[];
  /** Concepts with anything new, questions or exercises (the dots on the Mapa). */
  conceptIds: ReadonlySet<string>;
  /** Questions plus exercises: the number on the app icon. */
  count: number;
}

/** The instant after which an item is new: the "seen up to" mark, or the first-visit window. */
export function newsCutoff(seen: SeenRecord, now: Date): Timestamp {
  return seen.seenAt ?? new Date(now.getTime() - FIRST_VISIT_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/** Compares instants written by Postgres (`+00:00`, microseconds) and by the browser (`Z`) alike. */
const isAfter = (timestamp: Timestamp, cutoff: Timestamp) => Date.parse(timestamp) > Date.parse(cutoff);

export function findNews(
  { questions, exercises }: { questions: readonly Question[]; exercises: readonly Exercise[] },
  seen: SeenRecord,
  now: Date,
): News {
  const cutoff = newsCutoff(seen, now);
  const seenIds = new Set(seen.seenIds);
  const fresh = <T extends { id: string; createdAt: Timestamp; retiredAt: Timestamp | null }>(item: T) =>
    item.retiredAt === null && !seenIds.has(item.id) && isAfter(item.createdAt, cutoff);
  const byTime = <T extends { createdAt: Timestamp }>(a: T, b: T) => Date.parse(a.createdAt) - Date.parse(b.createdAt);

  const newQuestions = questions.filter(fresh).sort(byTime);
  // An exercise the learner already opened and changed or ran was seen, maybe on another device.
  const newExercises = exercises
    .filter((exercise) => fresh(exercise) && exercise.attempts === 0 && exercise.code === null && exercise.passedAt === null)
    .sort(byTime);

  const perConcept = new Map<string, number>();
  for (const { conceptId } of newQuestions) perConcept.set(conceptId, (perConcept.get(conceptId) ?? 0) + 1);
  // Stable sort: concepts with the same count keep the order their first question arrived in.
  const questionConceptIds = [...perConcept.keys()].sort((a, b) => perConcept.get(b)! - perConcept.get(a)!);
  const conceptIds = new Set([...questionConceptIds, ...newExercises.map((exercise) => exercise.conceptId)]);

  return {
    questions: newQuestions,
    exercises: newExercises,
    questionConceptIds,
    conceptIds,
    count: newQuestions.length + newExercises.length,
  };
}

/** The newest creation time among the items (to dismiss up to it even when the server's clock is ahead). */
export function latestCreatedAt(items: readonly { createdAt: Timestamp }[], now: Date): Timestamp {
  let latest = now.getTime();
  for (const { createdAt } of items) latest = Math.max(latest, Date.parse(createdAt) || 0);
  return new Date(latest).toISOString();
}

/** One piece of the card's title: text, or a number that rolls when it changes. */
export type TitlePart = string | { count: number };

/**
 * "Seu agente preparou 13 perguntas novas", "… e 2 exercícios de código", or "2 exercícios de código novos".
 * In parts, so the numbers can roll up when more arrive.
 */
export function newsTitleParts({ questions, exercises }: Pick<News, 'questions' | 'exercises'>): TitlePart[] {
  const q = questions.length;
  const e = exercises.length;
  const questionsWord = q === 1 ? ' pergunta nova' : ' perguntas novas';
  const exercisesWord = e === 1 ? ' exercício de código' : ' exercícios de código';
  if (q > 0 && e > 0) return ['Seu agente preparou ', { count: q }, `${questionsWord} e `, { count: e }, exercisesWord];
  if (q > 0) return ['Seu agente preparou ', { count: q }, questionsWord];
  if (e > 0) return [{ count: e }, `${exercisesWord} ${e === 1 ? 'novo' : 'novos'}`];
  return [];
}

export const newsTitle = (news: Pick<News, 'questions' | 'exercises'>): string =>
  newsTitleParts(news)
    .map((part) => (typeof part === 'string' ? part : String(part.count)))
    .join('');

/** The concept chips: at most `NEWS_CHIPS_SHOWN` titles, and how many more there are ("+N"). */
export function newsChips(news: Pick<News, 'questionConceptIds'>, concepts: readonly Concept[]): { chips: Concept[]; more: number } {
  const byId = new Map(concepts.map((concept) => [concept.id, concept]));
  const known = news.questionConceptIds.flatMap((id) => byId.get(id) ?? []);
  return { chips: known.slice(0, NEWS_CHIPS_SHOWN), more: Math.max(0, known.length - NEWS_CHIPS_SHOWN) };
}
