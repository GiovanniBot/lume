import { createContext, useContext } from 'react';
import type { DataStore, SessionUser } from './DataStore';

export type SessionState = { status: 'loading' } | { status: 'signedOut' } | { status: 'signedIn'; user: SessionUser };

export interface StoreContextValue {
  store: DataStore;
  session: SessionState;
}

export const StoreContext = createContext<StoreContextValue | null>(null);

function useStoreContext(): StoreContextValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside <StoreProvider>');
  return value;
}

export const useStore = (): DataStore => useStoreContext().store;
export const useSession = (): SessionState => useStoreContext().session;
