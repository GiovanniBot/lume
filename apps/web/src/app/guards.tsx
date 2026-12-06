import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Loading } from '../components/Status';
import { AGENT_PATH } from '../components/tabs';
import { useSession, useStore } from '../data/storeContext';
import { afterSignIn, returnPath } from './returnTo';

/**
 * The app's tabs: only with a session (an account, or "Experimentar sem conta" in local mode).
 * Signed out, the visitor signs in and comes back to the same address, query string included.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'loading') return <Loading />;
  if (session.status === 'signedOut') return <Navigate to="/entrar" replace state={{ from: returnPath(location) }} />;
  return children;
}

/** Entry screens: someone already inside goes straight to where they were heading. */
export function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (session.status === 'loading') return <Loading />;
  if (session.status === 'signedIn') {
    return <Navigate to={afterSignIn(location.state)} replace />;
  }
  return children;
}

/** Screens that only make sense with Supabase (accounts, passwords). */
export function CloudOnly({ children }: { children: ReactNode }) {
  return useStore().mode === 'cloud' ? children : <Navigate to="/entrar" replace />;
}

/** `/caminho`, the path's old page: the Trilha (`/mapa`), with the same query (`?fim=1`). */
export function PathRedirect() {
  const { search } = useLocation();
  return <Navigate to={{ pathname: '/mapa', search }} replace />;
}

/** `/agente`, the old Agente tab: the agent setup in Configurações, with the same query and hash (`#pacote`). */
export function AgentRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: AGENT_PATH, search, hash }} replace />;
}
