import { pickOne, type Rng } from './random';
import { initialMastery, isDue } from './srs';
import type { Concept, Day, Mastery, Question } from './types';

export interface SessionItem {
  conceptId: string;
  questionId: string;
  /** A wrong answer brings the question back once at the end; that repeat never moves the box. */
  isRepeat: boolean;
  /**
   * Another question on a concept already asked earlier in the same session (only in `buildQuestionSession`):
   * saved as an answer and counted on the end screen, but only the concept's first question moves its box.
   */
  extra?: boolean;
}

export interface SessionInput {
  concepts: readonly Concept[];
  questions: readonly Question[];
  mastery: readonly Mastery[];
  today: Day;
  dailyGoal: number;
  rng?: Rng;
  /**
   * Question ids to put first ("Revisar agora" on Hoje's news card): due concepts with one of these come
   * before the others, and the question asked for them is one of these. The rest of the order is unchanged.
   */
  prefer?: ReadonlySet<string>;
}

function activeQuestionsByConcept(questions: readonly Question[]): Map<string, Question[]> {
  const byConcept = new Map<string, Question[]>();
  for (const question of questions) {
    if (question.retiredAt !== null) continue;
    const list = byConcept.get(question.conceptId) ?? [];
    list.push(question);
    byConcept.set(question.conceptId, list);
  }
  return byConcept;
}

/** Random question for the concept, avoiding the one seen last time when there is another. */
export function pickQuestion(candidates: readonly Question[], lastQuestionId: string | null, rng: Rng): Question | undefined {
  const fresh = candidates.filter((question) => question.id !== lastQuestionId);
  return pickOne(fresh.length > 0 ? fresh : candidates, rng);
}

/**
 * Today's session: concepts due today or earlier that have at least one active question,
 * lowest box first (then the most overdue, then catalog order), up to `dailyGoal`, one question each.
 */
export function buildSession({ concepts, questions, mastery, today, dailyGoal, rng = Math.random, prefer }: SessionInput): SessionItem[] {
  const questionsByConcept = activeQuestionsByConcept(questions);
  const masteryByConcept = new Map(mastery.map((row) => [row.conceptId, row]));
  const preferredByConcept = new Map<string, Question[]>();
  for (const [conceptId, list] of questionsByConcept) {
    const preferred = prefer ? list.filter((question) => prefer.has(question.id)) : [];
    if (preferred.length > 0) preferredByConcept.set(conceptId, preferred);
  }
  const rank = (conceptId: string) => (preferredByConcept.has(conceptId) ? 0 : 1);

  const due = concepts
    .filter((concept) => questionsByConcept.has(concept.id))
    .map((concept) => ({ concept, state: masteryByConcept.get(concept.id) ?? initialMastery(today) }))
    .filter(({ state }) => isDue(state, today))
    .sort(
      (a, b) =>
        rank(a.concept.id) - rank(b.concept.id) ||
        a.state.box - b.state.box ||
        a.state.dueOn.localeCompare(b.state.dueOn) ||
        a.concept.position - b.concept.position ||
        a.concept.id.localeCompare(b.concept.id),
    )
    .slice(0, Math.max(0, dailyGoal));

  return due.flatMap(({ concept }) => {
    const last = masteryByConcept.get(concept.id)?.lastQuestionId ?? null;
    const candidates = preferredByConcept.get(concept.id) ?? questionsByConcept.get(concept.id) ?? [];
    const question = pickQuestion(candidates, last, rng);
    return question ? [{ conceptId: concept.id, questionId: question.id, isRepeat: false }] : [];
  });
}

/**
 * A session of exactly these questions, in this order, whether their concepts are due or not ("Responder as
 * novas" on Hoje's news card). Retired and unknown ids are left out, and so are repeated ids. Each concept's
 * first question moves its box like a normal review; the others are `extra`, so one sitting never moves a
 * concept more than one box.
 */
export function buildQuestionSession(questions: readonly Question[], ids: readonly string[]): SessionItem[] {
  const active = new Map(questions.filter((question) => question.retiredAt === null).map((question) => [question.id, question]));
  const asked = new Set<string>();
  const items: SessionItem[] = [];
  for (const id of new Set(ids)) {
    const question = active.get(id);
    if (!question) continue;
    const extra = asked.has(question.conceptId);
    asked.add(question.conceptId);
    items.push({ conceptId: question.conceptId, questionId: question.id, isRepeat: false, ...(extra ? { extra: true } : {}) });
  }
  return items;
}

/** After answering `item`: a first wrong answer appends the same question once more at the end. */
export function requeueIfWrong(queue: readonly SessionItem[], item: SessionItem, correct: boolean): SessionItem[] {
  if (correct || item.isRepeat) return [...queue];
  return [...queue, { ...item, isRepeat: true }];
}

/** Count of concepts due today (what "N conceitos para revisar hoje" shows). */
export function countDue(input: Omit<SessionInput, 'rng' | 'dailyGoal'>): number {
  return buildSession({ ...input, dailyGoal: Number.POSITIVE_INFINITY }).length;
}

/**
 * The next day something will be due, for "Tudo em dia". `null` when there are no questions at all.
 * Concepts without a mastery row are due today.
 */
export function nextReviewDay(
  questions: readonly Question[],
  mastery: readonly Pick<Mastery, 'conceptId' | 'dueOn'>[],
  today: Day,
): Day | null {
  const conceptIds = activeQuestionsByConcept(questions).keys();
  const dueByConcept = new Map(mastery.map((row) => [row.conceptId, row.dueOn]));
  let next: Day | null = null;
  for (const conceptId of conceptIds) {
    const dueOn = dueByConcept.get(conceptId) ?? today;
    if (next === null || dueOn < next) next = dueOn;
  }
  return next;
}
