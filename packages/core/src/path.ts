import type { Exercise, Lesson, Timestamp } from './types';

/**
 * The study path ("o caminho"): every concept the agent prepared, in the order it prepared them, each as its lesson
 * followed by its coding exercises. The learner walks it with Voltar / Continuar.
 */
export type PathStep =
  | { kind: 'lesson'; conceptId: string; lesson: Lesson; done: boolean }
  | { kind: 'exercise'; conceptId: string; exercise: Exercise; done: boolean };

export interface PathInput {
  lessons: readonly Lesson[];
  exercises: readonly Exercise[];
  /** When given, steps of a concept missing from it (a personal concept that no longer exists) are left out. */
  concepts?: readonly { id: string }[];
}

/**
 * Milliseconds of a timestamp. Postgres and Realtime do not always write them the same way
 * (`2026-12-06T10:00:00+00:00` or `2026-12-06 10:00:00.123456+00`), so plain string order is not enough.
 */
function instant(timestamp: Timestamp): number {
  const parsed = Date.parse(timestamp.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
  return Number.isNaN(parsed) ? 0 : parsed;
}

const byCreation = <T extends { id: string; createdAt: Timestamp }>(a: T, b: T) =>
  instant(a.createdAt) - instant(b.createdAt) || a.id.localeCompare(b.id);

/**
 * The path from the active (not retired) lessons and exercises. A concept's place on the path is its lesson's
 * creation time when it has one (a rewritten or reinforcement lesson moves the concept to where it was rewritten,
 * as a new unread step), otherwise its first exercise's; ties by concept id. Inside a concept, the lesson first,
 * then the exercises, oldest first. A lesson is done once read, an exercise once every test passed.
 */
export function buildPath({ lessons, exercises, concepts }: PathInput): PathStep[] {
  const known = concepts ? new Set(concepts.map((concept) => concept.id)) : null;
  const groups = new Map<string, { lesson: Lesson | null; exercises: Exercise[] }>();
  const groupOf = (conceptId: string) => {
    let group = groups.get(conceptId);
    if (!group) {
      group = { lesson: null, exercises: [] };
      groups.set(conceptId, group);
    }
    return group;
  };

  for (const lesson of lessons) {
    if (lesson.retiredAt !== null || (known && !known.has(lesson.conceptId))) continue;
    const group = groupOf(lesson.conceptId);
    // The database keeps one active lesson per concept; should two ever meet here, the newest wins.
    if (!group.lesson || byCreation(group.lesson, lesson) < 0) group.lesson = lesson;
  }
  for (const exercise of exercises) {
    if (exercise.retiredAt !== null || (known && !known.has(exercise.conceptId))) continue;
    groupOf(exercise.conceptId).exercises.push(exercise);
  }

  const placed = [...groups].map(([conceptId, group]) => {
    const ordered = [...group.exercises].sort(byCreation);
    const at = group.lesson ? instant(group.lesson.createdAt) : instant(ordered[0]!.createdAt);
    return { conceptId, at, lesson: group.lesson, exercises: ordered };
  });
  placed.sort((a, b) => a.at - b.at || a.conceptId.localeCompare(b.conceptId));
  return placed.flatMap(({ conceptId, lesson, exercises: ordered }) => {
    const steps: PathStep[] = [];
    if (lesson) steps.push({ kind: 'lesson', conceptId, lesson, done: lesson.readAt !== null });
    for (const exercise of ordered) steps.push({ kind: 'exercise', conceptId, exercise, done: exercise.passedAt !== null });
    return steps;
  });
}

/** A stable key for a step: `lesson:<id>` or `exercise:<id>`. */
export function stepKey(step: PathStep): string {
  return step.kind === 'lesson' ? `lesson:${step.lesson.id}` : `exercise:${step.exercise.id}`;
}

/** Where the step opens in the app: `/licao/<id>` or `/exercicio/<id>`. */
export function stepHref(step: PathStep): string {
  return step.kind === 'lesson' ? `/licao/${step.lesson.id}` : `/exercicio/${step.exercise.id}`;
}

/** The first step not done yet; -1 when every step is done or the path is empty. */
export function currentStepIndex(steps: readonly PathStep[]): number {
  return steps.findIndex((step) => !step.done);
}

/** The step right after the one with `key`; `null` at the end or when `key` is not on the path. */
export function stepAfter(steps: readonly PathStep[], key: string): PathStep | null {
  const index = steps.findIndex((step) => stepKey(step) === key);
  return index === -1 ? null : (steps[index + 1] ?? null);
}

/** The step right before the one with `key`; `null` at the start or when `key` is not on the path. */
export function stepBefore(steps: readonly PathStep[], key: string): PathStep | null {
  const index = steps.findIndex((step) => stepKey(step) === key);
  return index <= 0 ? null : (steps[index - 1] ?? null);
}

/** How far along the path the learner is. */
export function pathProgress(steps: readonly PathStep[]): { done: number; total: number } {
  return { done: steps.filter((step) => step.done).length, total: steps.length };
}

/** One concept of the path in a few numbers, for the agent's context (the same shape the database returns). */
export interface PathConceptSummary {
  conceptId: string;
  /** Whether the concept has an active lesson, and whether the learner read it. */
  hasLesson: boolean;
  lessonRead: boolean;
  /** Active exercises, and how many of them every test passed. */
  exercises: number;
  exercisesSolved: number;
  /** Its place on the path: the lesson's creation time, or the first exercise's when there is no lesson. */
  placedAt: Timestamp;
}

/**
 * Summarises the path per concept, in path order (the same rule as `buildPath`). Takes only what it needs, so the
 * MCP server's local mode (which never sees the learner's progress) can use it too.
 */
export function summarizePath(
  lessons: readonly Pick<Lesson, 'conceptId' | 'createdAt' | 'retiredAt' | 'readAt'>[],
  exercises: readonly Pick<Exercise, 'conceptId' | 'createdAt' | 'retiredAt' | 'passedAt'>[],
): PathConceptSummary[] {
  const byConcept = new Map<string, PathConceptSummary>();
  const summaryOf = (conceptId: string, createdAt: Timestamp) => {
    let summary = byConcept.get(conceptId);
    if (!summary) {
      summary = { conceptId, hasLesson: false, lessonRead: false, exercises: 0, exercisesSolved: 0, placedAt: createdAt };
      byConcept.set(conceptId, summary);
    }
    return summary;
  };
  for (const lesson of lessons) {
    if (lesson.retiredAt !== null) continue;
    const summary = summaryOf(lesson.conceptId, lesson.createdAt);
    if (summary.hasLesson && instant(lesson.createdAt) < instant(summary.placedAt)) continue;
    summary.hasLesson = true;
    summary.lessonRead = lesson.readAt !== null;
    summary.placedAt = lesson.createdAt;
  }
  for (const exercise of exercises) {
    if (exercise.retiredAt !== null) continue;
    const summary = summaryOf(exercise.conceptId, exercise.createdAt);
    summary.exercises++;
    if (exercise.passedAt !== null) summary.exercisesSolved++;
    if (!summary.hasLesson && instant(exercise.createdAt) < instant(summary.placedAt)) summary.placedAt = exercise.createdAt;
  }
  return [...byConcept.values()].sort(
    (a, b) => instant(a.placedAt) - instant(b.placedAt) || a.conceptId.localeCompare(b.conceptId),
  );
}
