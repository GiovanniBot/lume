import { TRACKS, type Concept, type MasteryColor, type Mastery, type Question, type Track } from '@lume/core';
import { emptyCounts, masteryColorOf, type MasteryCounts } from './mastery';

export interface TrackProgress {
  total: number;
  counts: MasteryCounts;
}

/** Concepts and mastery colours of every track, in one pass over the concepts. */
export function trackProgress(
  concepts: readonly Concept[],
  questions: readonly Question[],
  mastery: readonly Mastery[],
): Record<Track, TrackProgress> {
  const progress = Object.fromEntries(TRACKS.map((track) => [track, { total: 0, counts: emptyCounts() }])) as Record<
    Track,
    TrackProgress
  >;
  const colorOf = masteryColorOf(questions, mastery);
  for (const concept of concepts) {
    const entry = progress[concept.track];
    entry.total += 1;
    entry.counts[colorOf(concept.id)] += 1;
  }
  return progress;
}

/**
 * The concept to study next in a track: the first one in track order with no questions yet whose
 * prerequisites in the same track have all been started; otherwise the first one still being learned
 * (red or yellow); `undefined` when everything there is green.
 */
export function nextConcept(
  trackConcepts: readonly Concept[],
  colorById: ReadonlyMap<string, MasteryColor>,
): Concept | undefined {
  const ordered = [...trackConcepts].sort((a, b) => a.position - b.position);
  const inTrack = new Set(ordered.map((concept) => concept.id));
  const colorOf = (id: string) => colorById.get(id) ?? 'grey';
  const ready = ordered.find(
    (concept) =>
      colorOf(concept.id) === 'grey' &&
      concept.prerequisites.every((id) => !inTrack.has(id) || colorOf(id) !== 'grey'),
  );
  return ready ?? ordered.find((concept) => colorOf(concept.id) === 'red' || colorOf(concept.id) === 'yellow');
}

/** The learner's chosen tracks first (in map order), then the rest. */
export function orderTracks(studyTracks: readonly Track[] | null): Track[] {
  const chosen = new Set(studyTracks ?? []);
  return [...TRACKS.filter((track) => chosen.has(track)), ...TRACKS.filter((track) => !chosen.has(track))];
}
