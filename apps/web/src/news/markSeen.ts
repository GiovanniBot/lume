import type { Exercise, Question } from '@lume/core';
import { findNews, newsCutoff } from './news';
import { markSeen, readSeen } from './seenStore';

/**
 * Marks as seen whichever of these items is still new: the questions when a review ends, an exercise when it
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
