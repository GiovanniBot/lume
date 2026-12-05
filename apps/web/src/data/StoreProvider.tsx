import { useEffect, useState, type ReactNode } from 'react';
import type { DataStore, SessionUser } from './DataStore';
import { StoreContext, type SessionState } from './storeContext';

/** Gives every screen the data store and keeps the session state in sync with it. */
export function StoreProvider({ store, children }: { store: DataStore; children: ReactNode }) {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });

  useEffect(() => {
    const apply = (user: SessionUser | null) => setSession(user ? { status: 'signedIn', user } : { status: 'signedOut' });
    let active = true;
    store.getUser().then((user) => active && apply(user));
    const unsubscribe = store.onUserChange(apply);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [store]);

  return <StoreContext.Provider value={{ store, session }}>{children}</StoreContext.Provider>;
}
