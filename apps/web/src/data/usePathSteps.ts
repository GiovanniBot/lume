import { buildPath } from '@lume/core';
import { useCallback } from 'react';
import { useStore } from './storeContext';
import { useLoad } from './useLoad';

/**
 * The study path for the full-screen steps (the lesson and the exercise, outside the tabs' shared data): the
 * active lessons and exercises in path order, with the concepts to name them.
 */
export function usePathSteps() {
  const store = useStore();
  const load = useCallback(async () => {
    const [lessons, exercises, concepts] = await Promise.all([store.listLessons(), store.listExercises(), store.listConcepts()]);
    return { steps: buildPath({ lessons, exercises, concepts }), concepts };
  }, [store]);
  return useLoad(load);
}
