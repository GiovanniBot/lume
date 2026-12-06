import type { Exercise, Lesson, Question } from '@lume/core';
import type { NewItem } from './DataStore';

/**
 * Adds a question, exercise or lesson that arrived live to the loaded study data. The same row can come twice (a
 * refetch on focus raced the live insert), so a known id changes nothing and the same object comes back.
 * A new lesson replaces the concept's previous one: the database retired it in the same statement, and Realtime
 * only announces the insert.
 */
export function mergeNewItem<T extends { questions: Question[]; exercises: Exercise[]; lessons: Lesson[] }>(data: T, item: NewItem): T {
  if (item.kind === 'question') {
    const { question } = item;
    // `questions` holds active ones only.
    if (question.retiredAt !== null || data.questions.some((known) => known.id === question.id)) return data;
    return { ...data, questions: [...data.questions, question] };
  }
  if (item.kind === 'lesson') {
    const { lesson } = item;
    // `lessons` holds active ones only.
    if (lesson.retiredAt !== null || data.lessons.some((known) => known.id === lesson.id)) return data;
    return { ...data, lessons: [...data.lessons.filter((known) => known.conceptId !== lesson.conceptId), lesson] };
  }
  const { exercise } = item;
  if (data.exercises.some((known) => known.id === exercise.id)) return data;
  return { ...data, exercises: [...data.exercises, exercise] };
}
