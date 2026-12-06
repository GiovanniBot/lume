import { masteryColor, type Concept, type Day, type Mastery, type MasteryColor, type Question } from '@lume/core';

export type MasteryCounts = Record<MasteryColor, number>;

export const emptyCounts = (): MasteryCounts => ({ green: 0, yellow: 0, red: 0, grey: 0 });

/** A lookup of each concept's mastery colour, built once from the learner's questions and mastery rows. */
export function masteryColorOf(questions: readonly Question[], mastery: readonly Mastery[]): (conceptId: string) => MasteryColor {
  const questionCount = new Map<string, number>();
  for (const question of questions) questionCount.set(question.conceptId, (questionCount.get(question.conceptId) ?? 0) + 1);
  const boxes = new Map(mastery.map((row) => [row.conceptId, row.box]));
  return (conceptId) => masteryColor(questionCount.get(conceptId) ?? 0, boxes.get(conceptId));
}

/** How many concepts are in each mastery colour. */
export function masteryCounts(concepts: readonly Concept[], questions: readonly Question[], mastery: readonly Mastery[]): MasteryCounts {
  const colorOf = masteryColorOf(questions, mastery);
  const counts = emptyCounts();
  for (const concept of concepts) counts[colorOf(concept.id)] += 1;
  return counts;
}

export interface UpcomingReview {
  conceptId: string;
  title: string;
  dueOn: Day;
  color: MasteryColor;
}

/** The next reviews after today, soonest first (concepts with questions only). */
export function upcomingReviews(
  concepts: readonly Concept[],
  questions: readonly Question[],
  mastery: readonly Mastery[],
  today: Day,
  limit = 5,
): UpcomingReview[] {
  const withQuestions = new Set(questions.map((question) => question.conceptId));
  const titles = new Map(concepts.map((concept) => [concept.id, concept.title]));
  return mastery
    .filter((row) => row.dueOn > today && withQuestions.has(row.conceptId) && titles.has(row.conceptId))
    .sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : a.box - b.box))
    .slice(0, limit)
    .map((row) => ({ conceptId: row.conceptId, title: titles.get(row.conceptId)!, dueOn: row.dueOn, color: masteryColor(1, row.box) }));
}
