import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Loading } from '../components/Status';
import { useSession, useStore } from '../data/storeContext';

/** The app's tabs: only with a session (an account, or "Experimentar sem conta" in local mode). */
export function RequireSession({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'loading') return <Loading />;
  if (session.status === 'signedOut') return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  return children;
}

/** Entry screens: someone already inside goes straight to where they were heading. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'loading') return <Loading />;
  if (session.status === 'signedIn') {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={from ?? '/hoje'} replace />;
  }
  return children;
}

/** Screens that only make sense with Supabase (accounts, passwords). */
export function CloudOnly({ children }: { children: ReactNode }) {
  return useStore().mode === 'cloud' ? children : <Navigate to="/entrar" replace />;
}
