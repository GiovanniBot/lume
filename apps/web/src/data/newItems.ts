import type { Exercise, Question } from '@lume/core';
import type { NewItem } from './DataStore';

/**
 * Adds a question or exercise that arrived live to the loaded study data. The same row can come twice (a
 * refetch on focus raced the live insert), so a known id changes nothing and the same object comes back.
 */
export function mergeNewItem<T extends { questions: Question[]; exercises: Exercise[] }>(data: T, item: NewItem): T {
  if (item.kind === 'question') {
    const { question } = item;
    // `questions` holds active ones only.
    if (question.retiredAt !== null || data.questions.some((known) => known.id === question.id)) return data;
    return { ...data, questions: [...data.questions, question] };
  }
  const { exercise } = item;
  if (data.exercises.some((known) => known.id === exercise.id)) return data;
  return { ...data, exercises: [...data.exercises, exercise] };
}
