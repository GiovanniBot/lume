import { TRACKS, TRACK_META, exerciseStatus, sortExercises, type Concept, type Exercise, type Track } from '@lume/core';
import { plural } from '../../lib/format';

/** The Código tab's exercises in its three sections, retired ones left out. */
export interface ExerciseGroups {
  /** Worked on but not solved, oldest first. */
  started: Exercise[];
  /** Not opened yet, oldest first. */
  fresh: Exercise[];
  /** Every test passed at least once, most recently solved first. */
  solved: Exercise[];
}

export function groupExercises(exercises: readonly Exercise[]): ExerciseGroups {
  const groups: ExerciseGroups = { started: [], fresh: [], solved: [] };
  for (const exercise of sortExercises(exercises.filter((exercise) => exercise.retiredAt === null))) {
    const status = exerciseStatus(exercise);
    if (status === 'started') groups.started.push(exercise);
    else if (status === 'new') groups.fresh.push(exercise);
    else groups.solved.push(exercise);
  }
  groups.solved.sort((a, b) => Date.parse(b.passedAt ?? '') - Date.parse(a.passedAt ?? ''));
  return groups;
}

/** "3 em aberto · 5 resolvidos", leaving out a zero part; empty with no exercises (the empty state says it). */
export function exercisesSubtitle({ started, fresh, solved }: ExerciseGroups): string {
  const open = started.length + fresh.length;
  const parts: string[] = [];
  if (open > 0) parts.push(`${open} em aberto`);
  if (solved.length > 0) parts.push(plural(solved.length, 'resolvido'));
  return parts.join(' · ');
}

/** The quiet line of a row on the Código tab: "JavaScript · Closures". */
export function exerciseDetail(exercise: Pick<Exercise, 'conceptId'>, concepts: ReadonlyMap<string, Concept>): string | undefined {
  const concept = concepts.get(exercise.conceptId);
  return concept ? `${TRACK_META[concept.track].title} · ${concept.title}` : undefined;
}

/**
 * The tracks to filter by, in the map's order: every track with an exercise, but only when the open exercises
 * span two tracks or more (otherwise the filter would have nothing to separate).
 */
export function filterTracks(groups: ExerciseGroups, concepts: ReadonlyMap<string, Concept>): Track[] {
  const trackOf = (exercise: Exercise) => concepts.get(exercise.conceptId)?.track;
  const openTracks = new Set([...groups.started, ...groups.fresh].map(trackOf));
  openTracks.delete(undefined);
  if (openTracks.size < 2) return [];
  const all = new Set([...groups.started, ...groups.fresh, ...groups.solved].map(trackOf));
  return TRACKS.filter((track) => all.has(track));
}

/** The groups with only one track's exercises; `null` keeps them all. */
export function filterGroups(groups: ExerciseGroups, track: Track | null, concepts: ReadonlyMap<string, Concept>): ExerciseGroups {
  if (track === null) return groups;
  const keep = (exercise: Exercise) => concepts.get(exercise.conceptId)?.track === track;
  return { started: groups.started.filter(keep), fresh: groups.fresh.filter(keep), solved: groups.solved.filter(keep) };
}

/** Router state of the Código tab's links: the exercise screen's "back" returns there. */
export const FROM_EXERCISES = { from: '/codigo' } as const;

export function openedFromExercises(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { from?: unknown }).from === FROM_EXERCISES.from;
}
