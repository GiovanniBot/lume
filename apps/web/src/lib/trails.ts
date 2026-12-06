import { TRACKS, type Track } from '@lume/core';

/**
 * Trilhas: ready-made routes ("Full-stack", "Back-end"…) made of módulos (the subjects, core `TRACKS`). The learner's
 * trail is not stored: it is derived from `profile.studyTracks` (`currentTrail`).
 */
export type TrailId = 'from-zero' | 'front-end' | 'back-end' | 'full-stack' | 'first-job';

export interface Trail {
  id: TrailId;
  title: string;
  description: string;
  /** Its modules, in map order (`TRACKS`). */
  tracks: readonly Track[];
}

/** The catalog, in the order it is offered. Ids are stable. */
export const TRAILS: readonly Trail[] = [
  {
    id: 'from-zero',
    title: 'Começando do zero',
    description: 'Os fundamentos para quem nunca programou.',
    tracks: ['web', 'css', 'js'],
  },
  {
    id: 'front-end',
    title: 'Front-end',
    description: 'Construir interfaces: do HTML ao React com testes.',
    tracks: ['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing'],
  },
  {
    id: 'back-end',
    title: 'Back-end',
    description: 'Servidores, APIs, bancos de dados e como colocar no ar.',
    tracks: ['web', 'js', 'ts', 'git', 'tools', 'testing', 'backend', 'devops'],
  },
  {
    id: 'full-stack',
    title: 'Full-stack',
    description: 'Front-end, back-end e o básico de DevOps: a área mais comum entre devs hoje.',
    tracks: ['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'backend', 'devops'],
  },
  {
    id: 'first-job',
    title: 'Primeiro emprego',
    description: 'Portfólio, entrevistas e os hábitos de quem trabalha com código.',
    tracks: ['git', 'craft', 'career'],
  },
];

/** A set of modules as a selection, in map order. */
export function inMapOrder(tracks: Iterable<Track>): Track[] {
  const chosen = new Set(tracks);
  return TRACKS.filter((track) => chosen.has(track));
}

/** Whether two choices hold the same modules (in any order). */
export function sameTracks(a: readonly Track[], b: readonly Track[]): boolean {
  const set = new Set(a);
  return set.size === new Set(b).size && b.every((track) => set.has(track));
}

/** How close a custom choice is to a trail: shared modules over all modules of both (0 to 1). */
export function overlap(a: readonly Track[], b: readonly Track[]): number {
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 0;
  const set = new Set(a);
  return b.filter((track) => set.has(track)).length / union.size;
}

/** The overlap from which a custom choice is said to come from a trail. */
export const BASE_OVERLAP = 0.6;

/**
 * The learner's trail: none yet (no modules), a catalog trail (exactly its modules) or a custom one, `from` the
 * trail it came from when exactly one has the highest overlap and it is at least 60 %.
 */
export type CurrentTrail = { kind: 'none' } | { kind: 'catalog'; trail: Trail } | { kind: 'custom'; from: Trail | undefined };

export function currentTrail(studyTracks: readonly Track[] | null): CurrentTrail {
  const chosen = studyTracks ?? [];
  if (chosen.length === 0) return { kind: 'none' };
  const exact = TRAILS.find((trail) => sameTracks(trail.tracks, chosen));
  if (exact) return { kind: 'catalog', trail: exact };
  const scores = TRAILS.map((trail) => ({ trail, score: overlap(trail.tracks, chosen) }));
  const best = Math.max(...scores.map(({ score }) => score));
  const top = scores.filter(({ score }) => score === best);
  return { kind: 'custom', from: best >= BASE_OVERLAP && top.length === 1 ? top[0]!.trail : undefined };
}

/** "Full-stack", "Personalizada (a partir de Full-stack)", "Personalizada"; `null` with no trail yet. */
export function trailName(current: CurrentTrail): string | null {
  if (current.kind === 'none') return null;
  if (current.kind === 'catalog') return current.trail.title;
  return current.from ? `Personalizada (a partir de ${current.from.title})` : 'Personalizada';
}

/** "Full-stack · 10 módulos": the trail's name with its size, for the Mapa's subtitle. */
export function trailLine(studyTracks: readonly Track[] | null): string | null {
  const name = trailName(currentTrail(studyTracks));
  if (!name) return null;
  const count = (studyTracks ?? []).length;
  return `${name} · ${count} ${count === 1 ? 'módulo' : 'módulos'}`;
}

/**
 * Switching to `next`: the modules it takes out where the learner already has progress (an inline confirmation
 * names them; with none, the switch applies at once). In map order.
 */
export function removedWithProgress(current: readonly Track[], next: readonly Track[], started: ReadonlySet<Track>): Track[] {
  const keep = new Set(next);
  return inMapOrder(current.filter((track) => !keep.has(track) && started.has(track)));
}
