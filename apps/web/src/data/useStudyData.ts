import { useCallback } from 'react';
import { useStore } from './storeContext';
import { useLoad } from './useLoad';

/** Everything the Hoje and Mapa tabs read, loaded in parallel. */
export function useStudyData() {
  const store = useStore();
  const load = useCallback(async () => {
    const [profile, concepts, questions, mastery, studyDays] = await Promise.all([
      store.getProfile(),
      store.listConcepts(),
      store.listQuestions(),
      store.listMastery(),
      store.listStudyDays(),
    ]);
    return { profile, concepts, questions, mastery, studyDays };
  }, [store]);
  return useLoad(load);
}
