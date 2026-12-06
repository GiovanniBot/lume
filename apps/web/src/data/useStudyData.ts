import { useCallback } from 'react';
import { useStore } from './storeContext';
import { useLoad } from './useLoad';

/**
 * Loads everything the Hoje and Mapa tabs read, in parallel. Exercises include retired ones; lessons are the active
 * ones (one per concept), so `buildPath({ lessons, exercises, concepts })` gives the study path.
 * The tabs share one copy (`StudyDataProvider`, read with `useStudyData`); the review loads its own.
 */
export function useLoadStudyData() {
  const store = useStore();
  const load = useCallback(async () => {
    const [profile, concepts, questions, mastery, studyDays, exercises, lessons] = await Promise.all([
      store.getProfile(),
      store.listConcepts(),
      store.listQuestions(),
      store.listMastery(),
      store.listStudyDays(),
      // Retired ones too: Hoje tells someone who has had exercises that they are running out.
      store.listExercises({ includeRetired: true }),
      store.listLessons(),
    ]);
    return { profile, concepts, questions, mastery, studyDays, exercises, lessons };
  }, [store]);
  return useLoad(load);
}

export type StudyDataState = ReturnType<typeof useLoadStudyData>;
export type LoadedStudyData = Extract<StudyDataState, { status: 'ready' }>['data'];
