import { createContext, useContext } from 'react';
import type { News } from '../news/news';
import type { StudyDataState } from './useStudyData';

export interface NewsState {
  /** What the agent sent that the learner has not answered or opened yet on this device; `null` while loading. */
  news: News | null;
}

export interface StudyDataContextValue {
  data: StudyDataState;
  news: NewsState;
}

export const StudyDataContext = createContext<StudyDataContextValue | null>(null);

function useStudyDataContext(): StudyDataContextValue {
  const value = useContext(StudyDataContext);
  if (!value) throw new Error('useStudyData must be used inside <StudyDataProvider>');
  return value;
}

/** The study data the tabs share: loaded once, refreshed on focus and on navigation, merged with live arrivals. */
export const useStudyData = (): StudyDataState => useStudyDataContext().data;

/** "Novidades": what the learner's agent just sent. */
export const useNews = (): NewsState => useStudyDataContext().news;
