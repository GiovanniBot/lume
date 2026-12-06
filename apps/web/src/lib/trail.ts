import { TRACKS, type Concept, type Exercise, type Lesson, type Mastery, type MasteryColor, type PathStep, type Question, type Track } from '@lume/core';
import { pathCardTarget, prepareBatchRequest, upcomingConcepts } from './path';

/**
 * The Trilha (`/mapa`): the study path shown inside the map. These helpers say where the learner is (the step to
 * continue from), what each concept has (its base and exercises) and the state of each chosen track.
 */

/** The step to continue from: an unread reinforcement lesson first, then the first step not done (Hoje's rule). */
export function continueStep(steps: readonly PathStep[]): PathStep | undefined {
  const target = pathCardTarget(steps);
  return target.kind === 'next' || target.kind === 'reinforcement' ? target.step : undefined;
}

/** The path cut by concept, each concept's steps in path order. */
export function stepsByConcept(steps: readonly PathStep[]): Map<string, PathStep[]> {
  const byConcept = new Map<string, PathStep[]>();
  for (const step of steps) byConcept.set(step.conceptId, [...(byConcept.get(step.conceptId) ?? []), step]);
  return byConcept;
}

/** What a concept has on the path: its base (and whether it was read), its exercises, and whether all is done. */
export interface ConceptMarks {
  lesson: 'none' | 'new' | 'read';
  exercises: number;
  solved: number;
  /** It has steps and every one is done. */
  done: boolean;
}

export function conceptMarks(steps: readonly PathStep[]): ConceptMarks {
  const lesson = steps.find((step) => step.kind === 'lesson');
  const exercises = steps.filter((step) => step.kind === 'exercise');
  return {
    lesson: lesson ? (lesson.done ? 'read' : 'new') : 'none',
    exercises: exercises.length,
    solved: exercises.filter((step) => step.done).length,
    done: steps.length > 0 && steps.every((step) => step.done),
  };
}

/** Which half of a concept is missing ("Sem exercício ainda" / "Sem base ainda"); `all` with nothing prepared. */
export function missingHalf(marks: Pick<ConceptMarks, 'lesson' | 'exercises'>): 'all' | 'lesson' | 'exercise' | null {
  if (marks.lesson === 'none' && marks.exercises === 0) return 'all';
  if (marks.lesson === 'none') return 'lesson';
  if (marks.exercises === 0) return 'exercise';
  return null;
}

/**
 * The state of a chosen track, as a sequence: `done` (every concept read, solved and mastered), `current` (where the
 * learner is), `started` (something already done there), `next` (the first not-started track after the current one)
 * and `later` (the rest).
 */
export type TrackState = 'done' | 'current' | 'started' | 'next' | 'later';

export interface TrackTrail {
  state: TrackState;
  /** 1, 2, 3…: the place of the track among the chosen ones, in map order. */
  order: number;
  /** Steps of the path in this track not done yet. */
  ready: number;
  /** Steps of the path in this track, and how many are done. */
  pathDone: number;
  pathTotal: number;
}

export interface TrailInput {
  studyTracks: readonly Track[] | null;
  concepts: readonly Concept[];
  lessons: readonly Lesson[];
  exercises: readonly Exercise[];
  mastery: readonly Mastery[];
  colorOf: (conceptId: string) => MasteryColor;
}

/**
 * Strict on purpose (in practice rare): every concept of the track has its base read, every exercise solved and is
 * mastered. A track with no concepts is never done.
 */
export function isTrackDone(trackConcepts: readonly Concept[], byConcept: ReadonlyMap<string, PathStep[]>, colorOf: (conceptId: string) => MasteryColor): boolean {
  return (
    trackConcepts.length > 0 &&
    trackConcepts.every((concept) => {
      const marks = conceptMarks(byConcept.get(concept.id) ?? []);
      return marks.lesson === 'read' && marks.solved === marks.exercises && colorOf(concept.id) === 'green';
    })
  );
}

/** The modules where the learner already did something: an answered question, a read base or an exercise tried. */
export function startedTracks({
  concepts,
  lessons,
  exercises,
  mastery,
}: Pick<TrailInput, 'concepts' | 'lessons' | 'exercises' | 'mastery'>): Set<Track> {
  const trackOf = new Map(concepts.map((concept) => [concept.id, concept.track]));
  const started = new Set<Track>();
  const mark = (conceptId: string) => {
    const track = trackOf.get(conceptId);
    if (track) started.add(track);
  };
  for (const row of mastery) mark(row.conceptId);
  for (const lesson of lessons) if (lesson.readAt !== null) mark(lesson.conceptId);
  for (const exercise of exercises) if (exercise.attempts > 0 || exercise.passedAt !== null) mark(exercise.conceptId);
  return started;
}

/** The chosen tracks with their state, order and readiness, in map order. Empty with no chosen tracks. */
export function trackTrails({ studyTracks, concepts, lessons, exercises, mastery, colorOf }: TrailInput, steps: readonly PathStep[]): Map<Track, TrackTrail> {
  const chosen = new Set(studyTracks ?? []);
  const tracks = TRACKS.filter((track) => chosen.has(track));
  const trackOf = new Map(concepts.map((concept) => [concept.id, concept.track]));
  const byConcept = stepsByConcept(steps);

  const started = startedTracks({ concepts, lessons, exercises, mastery });

  const done = new Set(tracks.filter((track) => isTrackDone(concepts.filter((concept) => concept.track === track), byConcept, colorOf)));
  const step = continueStep(steps);
  const stepTrack = step ? trackOf.get(step.conceptId) : undefined;
  const current = stepTrack && chosen.has(stepTrack) && !done.has(stepTrack) ? stepTrack : tracks.find((track) => !done.has(track));
  const currentIndex = current ? tracks.indexOf(current) : -1;
  const next = tracks.find((track, index) => index > currentIndex && !done.has(track) && !started.has(track));

  const trails = new Map<Track, TrackTrail>();
  tracks.forEach((track, index) => {
    const inTrack = steps.filter((item) => trackOf.get(item.conceptId) === track);
    const pathDone = inTrack.filter((item) => item.done).length;
    const state: TrackState = done.has(track)
      ? 'done'
      : track === current
        ? 'current'
        : started.has(track)
          ? 'started'
          : track === next
            ? 'next'
            : 'later';
    trails.set(track, { state, order: index + 1, ready: inTrack.length - pathDone, pathDone, pathTotal: inTrack.length });
  });
  return trails;
}

/** How many concepts a track's request names. */
const TRACK_REQUEST_LIMIT = 3;

/**
 * The request for a track with nothing prepared: its next concepts not on the path yet (the "A seguir" rule, in that
 * one track). `undefined` when nothing is left there.
 */
export function trackRequest(
  track: Track,
  { concepts, questions, mastery }: { concepts: readonly Concept[]; questions: readonly Question[]; mastery: readonly Mastery[] },
  steps: readonly PathStep[],
): string | undefined {
  const onPath = new Set(steps.map((step) => step.conceptId));
  const next = upcomingConcepts({ profile: { studyTracks: [track] }, concepts, questions, mastery }, onPath, TRACK_REQUEST_LIMIT);
  return next.length > 0 ? prepareBatchRequest(next.map((concept) => concept.title)) : undefined;
}
