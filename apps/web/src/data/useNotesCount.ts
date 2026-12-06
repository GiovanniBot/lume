import { useCallback } from 'react';
import { useStore } from './storeContext';
import { useLoad } from './useLoad';

/** The number of passages kept from the bases (0 while loading or on error). */
export function useNotesCount(): number {
  const store = useStore();
  const notes = useLoad(useCallback(() => store.listNotes(), [store]));
  return notes.status === 'ready' ? notes.data.length : 0;
}
