import { currentStepIndex, stepHref, stepKey, TRACKS, type Concept, type Lesson, type Mastery, type PathStep, type Profile, type Question } from '@lume/core';
import { masteryColorOf } from './mastery';
import { nextConcept } from './tracks';

/**
 * Router state of every way into a step "in path mode" (the path bar, the Trilha's cards and concept sheet, Hoje's
 * path card and the lesson's "Continuar"): the step then shows the path bar and its back button goes to the concept's
 * sheet on its track (`/mapa/<track>?conceito=<id>`).
 */
export const PATH_STATE = { path: true } as const;

export function openedInPath(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { path?: unknown }).path === true;
}

/** Router state of the review's "Rever a base deste conceito": the lesson's back button returns to the review. */
export const FROM_REVIEW = { from: '/revisao' } as const;

export function openedFromReview(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as { from?: unknown }).from === FROM_REVIEW.from;
}

/** The title of a step, as the agent wrote it. */
export function stepTitle(step: PathStep): string {
  return step.kind === 'lesson' ? step.lesson.title : step.exercise.title;
}

/** "Base" or "Exercício": what kind of step it is. */
export function stepKindLabel(step: PathStep): string {
  return step.kind === 'lesson' ? 'Base' : 'Exercício';
}

/** "passo 3 de 8": where a step sits on the path (1-based). */
export function stepPosition(index: number, total: number): string {
  return `passo ${index + 1} de ${total}`;
}

/** What Hoje's path card points to. */
export type PathCardTarget =
  | { kind: 'empty' }
  | { kind: 'done' }
  | { kind: 'reinforcement'; step: Extract<PathStep, { kind: 'lesson' }> }
  | { kind: 'next'; step: PathStep };

/**
 * Hoje's path card: an unread reinforcement lesson comes first (the agent wrote it after a wrong answer), then the
 * first step not done yet. `empty` with no steps at all, `done` when every step is done.
 */
export function pathCardTarget(steps: readonly PathStep[]): PathCardTarget {
  if (steps.length === 0) return { kind: 'empty' };
  const reinforcement = steps.find(
    (step): step is Extract<PathStep, { kind: 'lesson' }> => step.kind === 'lesson' && !step.done && step.lesson.reason === 'reinforcement',
  );
  if (reinforcement) return { kind: 'reinforcement', step: reinforcement };
  const index = currentStepIndex(steps);
  return index === -1 ? { kind: 'done' } : { kind: 'next', step: steps[index]! };
}

/** One concept of the path, for the path panel: its steps (with their place on the path) and whether all are done. */
export interface PathGroup {
  conceptId: string;
  steps: { step: PathStep; index: number; key: string; href: string }[];
  done: boolean;
}

/** The path cut into its concepts, in path order (a concept's steps are always next to each other). */
export function groupPath(steps: readonly PathStep[]): PathGroup[] {
  const groups: PathGroup[] = [];
  steps.forEach((step, index) => {
    let group = groups.at(-1);
    if (!group || group.conceptId !== step.conceptId) {
      group = { conceptId: step.conceptId, steps: [], done: true };
      groups.push(group);
    }
    group.steps.push({ step, index, key: stepKey(step), href: stepHref(step) });
    if (!step.done) group.done = false;
  });
  return groups;
}

/** The concept's active lesson, if the agent wrote one. */
export function activeLessonOf(lessons: readonly Lesson[], conceptId: string): Lesson | undefined {
  return lessons
    .filter((lesson) => lesson.conceptId === conceptId && lesson.retiredAt === null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

/** The request to copy for the agent when the path is empty. */
export const PATH_START_REQUEST = 'Prepare o começo do meu caminho no Lume: a base e um exercício dos próximos conceitos das minhas trilhas.';

/** The request to copy for the agent at the end of what is ready, naming the next concept when there is one. */
export function pathMoreRequest(next: Pick<Concept, 'title'> | undefined): string {
  return next
    ? `Prepare os próximos passos do meu caminho no Lume, começando por ${next.title}: a base e um exercício.`
    : 'Prepare os próximos passos do meu caminho no Lume: a base e um exercício dos próximos conceitos das minhas trilhas.';
}

/** What a concept on the path has: "Base · 2 exercícios", and what is missing ("Sem exercício ainda"). */
export function groupContents(group: Pick<PathGroup, 'steps'>): { label: string; missing: 'exercise' | 'lesson' | null } {
  const lessons = group.steps.filter(({ step }) => step.kind === 'lesson').length;
  const exercises = group.steps.length - lessons;
  const parts = [lessons > 0 ? 'Base' : null, exercises > 0 ? `${exercises} ${exercises === 1 ? 'exercício' : 'exercícios'}` : null];
  return {
    label: parts.filter((part) => part !== null).join(' · '),
    missing: exercises === 0 ? 'exercise' : lessons === 0 ? 'lesson' : null,
  };
}

/** How many concepts "A seguir" shows. */
export const UPCOMING_LIMIT = 5;

/**
 * "A seguir": the concepts that come next in the learner's chosen tracks and are not on the path yet, in study order.
 * The track map's "próximo passo" rule (`nextConcept`, as `nextStudyConcept` uses it), applied again and again: the
 * chosen tracks in map order, each by position, a concept once its prerequisites in the track were started, picked
 * or are on the path; mastered (green) concepts never come back. Empty with no chosen tracks.
 */
export function upcomingConcepts(
  { profile, concepts, questions, mastery }: { profile: Pick<Profile, 'studyTracks'>; concepts: readonly Concept[]; questions: readonly Question[]; mastery: readonly Mastery[] },
  onPath: ReadonlySet<string>,
  limit = UPCOMING_LIMIT,
): Concept[] {
  const colorOf = masteryColorOf(questions, mastery);
  const chosen = new Set(profile.studyTracks ?? []);
  const picked: Concept[] = [];
  for (const track of TRACKS) {
    if (!chosen.has(track)) continue;
    // A concept left out of the candidates counts as done for the prerequisites of the others (see `nextConcept`).
    let candidates = concepts.filter((concept) => concept.track === track && !onPath.has(concept.id));
    const colors = new Map(candidates.map((concept) => [concept.id, colorOf(concept.id)]));
    while (picked.length < limit) {
      const next = nextConcept(candidates, colors);
      if (!next) break;
      picked.push(next);
      candidates = candidates.filter((concept) => concept.id !== next.id);
    }
    if (picked.length >= limit) break;
  }
  return picked;
}

/** The request for one concept of "A seguir". */
export const prepareStepRequest = (title: string) => `Prepare no Lume a base e um exercício sobre "${title}" (o próximo do meu caminho).`;

/** The request for a concept on the path that has a base but no exercise yet. */
export const exerciseRequest = (title: string) => `Crie um exercício de código no Lume sobre "${title}".`;

/** The request for a concept that has exercises but no base yet. */
export const lessonRequest = (title: string) => `Prepare no Lume a base do conceito "${title}".`;

/** The request for a concept the agent has not prepared at all (its sheet on the Trilha). */
export const conceptRequest = (title: string) => `Prepare no Lume a base e um exercício sobre "${title}".`;

/** The request for the whole of "A seguir": "… de Closures, Escopo e Hoisting." */
export function prepareBatchRequest(titles: readonly string[]): string {
  const list = titles.length > 1 ? `${titles.slice(0, -1).join(', ')} e ${titles.at(-1)}` : (titles[0] ?? '');
  return `Prepare os próximos passos do meu caminho no Lume: a base e um exercício de ${list}.`;
}
