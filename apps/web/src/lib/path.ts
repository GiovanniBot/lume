import { currentStepIndex, stepHref, stepKey, type Concept, type Lesson, type PathStep } from '@lume/core';

/**
 * Router state of every way into a step "in path mode" (the path bar, `/caminho`, Hoje's path card and the
 * lesson's "Continuar"): the exercise screen then shows the path bar and its back button goes to `/caminho`.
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

/** One concept of the path, for `/caminho`: its steps (with their place on the path) and whether all are done. */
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
