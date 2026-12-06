import type { Exercise, Question } from '@lume/core';
import type { DataStore } from '../data/DataStore';
import { findNews, newsCutoff } from './news';
import { markSeen, readSeen } from './seenStore';

/**
 * Marks as seen whichever of these items is still new: a question once it is answered, an exercise when it
 * opens. Used by screens outside the tabs (the review, the exercise), which do not share the tabs' data.
 */
export async function markSeenIfNew(
  userId: string,
  items: { questions?: readonly Question[]; exercises?: readonly Exercise[] },
  now = new Date(),
): Promise<void> {
  const seen = await readSeen(userId);
  const news = findNews({ questions: items.questions ?? [], exercises: items.exercises ?? [] }, seen, now);
  const ids = [...news.questions, ...news.exercises].map((item) => item.id);
  if (ids.length > 0) await markSeen(userId, ids, newsCutoff(seen, now));
}

/**
 * Drops the questions already answered, on any device (the store knows every answer), keeping the order.
 * When the store cannot tell (offline), keeps them all.
 */
export async function withoutAnswered(
  store: Pick<DataStore, 'answeredQuestionIds'>,
  questionIds: readonly string[],
): Promise<string[]> {
  if (questionIds.length === 0) return [];
  try {
    const answered = new Set(await store.answeredQuestionIds(questionIds));
    return questionIds.filter((id) => !answered.has(id));
  } catch {
    return [...questionIds];
  }
}
