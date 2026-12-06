import type { Exercise } from './types';

/** Where the learner is on an exercise: not opened yet, worked on, or every test passed at least once. */
export type ExerciseStatus = 'new' | 'started' | 'solved';

export function exerciseStatus(exercise: Pick<Exercise, 'passedAt' | 'attempts' | 'code'>): ExerciseStatus {
  if (exercise.passedAt !== null) return 'solved';
  if (exercise.attempts > 0 || exercise.code !== null) return 'started';
  return 'new';
}

/** Unsolved first (started before new), then by creation: what to show on Hoje and the concept sheet. */
export function sortExercises<T extends Pick<Exercise, 'passedAt' | 'attempts' | 'code' | 'createdAt'>>(exercises: readonly T[]): T[] {
  const rank: Record<ExerciseStatus, number> = { started: 0, new: 1, solved: 2 };
  return [...exercises].sort(
    (a, b) => rank[exerciseStatus(a)] - rank[exerciseStatus(b)] || a.createdAt.localeCompare(b.createdAt),
  );
}

/** One concept's exercises in a few numbers, for the agent's context. */
export interface ExerciseSummary {
  conceptId: string;
  total: number;
  solved: number;
  attempted: number;
  notStarted: number;
  /** Tests passed / total in the most recent run of any of the concept's exercises. */
  lastPassed: number | null;
  lastTotal: number | null;
  lastRunAt: string | null;
}

/** Summarises active exercises per concept, in the order concepts first appear. */
export function summarizeExercises(exercises: readonly Exercise[]): ExerciseSummary[] {
  const byConcept = new Map<string, ExerciseSummary>();
  for (const exercise of exercises) {
    if (exercise.retiredAt !== null) continue;
    let summary = byConcept.get(exercise.conceptId);
    if (!summary) {
      summary = { conceptId: exercise.conceptId, total: 0, solved: 0, attempted: 0, notStarted: 0, lastPassed: null, lastTotal: null, lastRunAt: null };
      byConcept.set(exercise.conceptId, summary);
    }
    summary.total++;
    const status = exerciseStatus(exercise);
    if (status === 'solved') summary.solved++;
    else if (status === 'started') summary.attempted++;
    else summary.notStarted++;
    if (exercise.lastRunAt && (!summary.lastRunAt || exercise.lastRunAt > summary.lastRunAt)) {
      summary.lastRunAt = exercise.lastRunAt;
      summary.lastPassed = exercise.lastPassed;
      summary.lastTotal = exercise.lastTotal;
    }
  }
  return [...byConcept.values()];
}

/** Active exercises not solved yet: the learner's stock of work to do. */
export function openExerciseCount(exercises: readonly Pick<Exercise, 'retiredAt' | 'passedAt'>[]): number {
  return exercises.filter((exercise) => exercise.retiredAt === null && exercise.passedAt === null).length;
}

/**
 * Whether Hoje warns that exercises are running out: only for a learner who has had exercises before (retired or
 * solved ones count) and has at most one unsolved left. Someone who never had any sees the empty state instead.
 * `exercises` must include retired ones.
 */
export function exercisesRunningLow(exercises: readonly Pick<Exercise, 'retiredAt' | 'passedAt'>[]): boolean {
  return exercises.length > 0 && openExerciseCount(exercises) <= 1;
}
