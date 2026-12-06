import { useCallback } from 'react';
import { useStore } from './storeContext';
import { useLoad } from './useLoad';

/** Everything the Hoje and Mapa tabs read, loaded in parallel. Exercises include retired ones. */
export function useStudyData() {
  const store = useStore();
  const load = useCallback(async () => {
    const [profile, concepts, questions, mastery, studyDays, exercises] = await Promise.all([
      store.getProfile(),
      store.listConcepts(),
      store.listQuestions(),
      store.listMastery(),
      store.listStudyDays(),
      // Retired ones too: Hoje tells someone who has had exercises that they are running out.
      store.listExercises({ includeRetired: true }),
    ]);
    return { profile, concepts, questions, mastery, studyDays, exercises };
  }, [store]);
  return useLoad(load);
}
