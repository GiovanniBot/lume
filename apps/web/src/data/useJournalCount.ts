import { useCallback } from 'react';
import { useStore } from './storeContext';
import { useLoad } from './useLoad';

/** The number of entries in the study diary (0 while loading or on error). */
export function useJournalCount(): number {
  const store = useStore();
  const journal = useLoad(useCallback(() => store.listJournal(), [store]));
  return journal.status === 'ready' ? journal.data.length : 0;
}
