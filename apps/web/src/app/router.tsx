import { Navigate, createBrowserRouter } from 'react-router';
import { Loading } from '../components/Status';
import { SignIn } from '../screens/auth/SignIn';
import { Today } from '../screens/tabs/Today';
import { AppShell } from './AppShell';
import { AgentRedirect, CloudOnly, PathRedirect, RedirectIfSignedIn, RequireSession } from './guards';
import { Root } from './Root';

// Hoje and Entrar (the screens the app opens on) are in the main bundle; the others load when first
// visited (and are precached by the service worker, so this also works offline).
export const router = createBrowserRouter([
  {
    element: <Root />,
    // A lazy route opened directly (a bookmark, a reload) shows the breathing logo while its code loads.
    HydrateFallback: Loading,
    children: [
      { path: '/entrar', element: <RedirectIfSignedIn><SignIn /></RedirectIfSignedIn> },
      {
        path: '/criar-conta',
        lazy: async () => {
          const { SignUp } = await import('../screens/auth/SignUp');
          return { element: <CloudOnly><RedirectIfSignedIn><SignUp /></RedirectIfSignedIn></CloudOnly> };
        },
      },
      {
        path: '/recuperar-senha',
        lazy: async () => {
          const { ResetPassword } = await import('../screens/auth/ResetPassword');
          return { element: <CloudOnly><ResetPassword /></CloudOnly> };
        },
      },
      // Reached from the e-mail link, which signs the learner in for this one purpose.
      {
        path: '/nova-senha',
        lazy: async () => {
          const { NewPassword } = await import('../screens/auth/NewPassword');
          return { element: <CloudOnly><NewPassword /></CloudOnly> };
        },
      },
      // Full screen, like the entry screens: ChatGPT, Claude, … ask to connect (Supabase's OAuth server
      // sends the learner here). Signed out, the learner signs in first and comes back with the same query.
      {
        path: '/oauth/consentir',
        lazy: async () => {
          const { OAuthConsent } = await import('../screens/oauth/OAuthConsent');
          return { element: <CloudOnly><RequireSession><OAuthConsent /></RequireSession></CloudOnly> };
        },
      },
      {
        element: <RequireSession><AppShell /></RequireSession>,
        children: [
          { path: '/hoje', element: <Today /> },
          { path: '/mapa', lazy: async () => ({ Component: (await import('../screens/map/TrackList')).TrackList }) },
          { path: '/mapa/:track', lazy: async () => ({ Component: (await import('../screens/map/TrackMap')).TrackMap }) },
          { path: '/codigo', lazy: async () => ({ Component: (await import('../screens/tabs/Exercises')).Exercises }) },
          { path: '/trilhas', lazy: async () => ({ Component: (await import('../screens/trails/Trails')).Trails }) },
          // The path used to have its own page; it lives in the Trilha now (`?fim=1` kept for the end card).
          { path: '/caminho', element: <PathRedirect /> },
          { path: '/anotacoes', lazy: async () => ({ Component: (await import('../screens/notes/Notes')).Notes }) },
          // An inner screen of Perfil: the study diary the agent reads, to review and prune.
          { path: '/diario', lazy: async () => ({ Component: (await import('../screens/journal/Journal')).Journal }) },
          // The agent setup lives in Configurações now; old links (and their #pacote) still land there.
          { path: '/agente', element: <AgentRedirect /> },
          { path: '/perfil', lazy: async () => ({ Component: (await import('../screens/tabs/Profile')).Profile }) },
          // An inner screen of Perfil (its tab stays highlighted): the reminder, appearance, AI, data and account.
          { path: '/configuracoes', lazy: async () => ({ Component: (await import('../screens/tabs/Settings')).Settings }) },
          { path: '/configuracoes/agente', lazy: async () => ({ Component: (await import('../screens/tabs/Agent')).Agent }) },
        ],
      },
      // Full screen, without the tab bar: "O que você quer estudar?", asked once after entering.
      {
        path: '/comecar',
        lazy: async () => {
          const { ChooseTracks } = await import('../screens/start/ChooseTracks');
          return { element: <RequireSession><ChooseTracks /></RequireSession> };
        },
      },
      // Full screen, the second first-run step: "Conecte o seu agente" (once per device).
      {
        path: '/comecar/agente',
        lazy: async () => {
          const { ConnectAgent } = await import('../screens/start/ConnectAgent');
          return { element: <RequireSession><ConnectAgent /></RequireSession> };
        },
      },
      // Full screen, without the tab bar: the review is a focused moment.
      {
        path: '/revisao',
        lazy: async () => {
          const { Review } = await import('../screens/review/Review');
          return { element: <RequireSession><Review /></RequireSession> };
        },
      },
      // Full screen, without the tab bar: a calm page to read, with the path's Voltar / Continuar at the bottom.
      {
        path: '/licao/:id',
        lazy: async () => {
          const { Lesson } = await import('../screens/lesson/Lesson');
          return { element: <RequireSession><Lesson /></RequireSession> };
        },
      },
      // Full screen, without the tab bar: the editor needs the room. CodeMirror loads only here.
      {
        path: '/exercicio/:id',
        lazy: async () => {
          const { Exercise } = await import('../screens/exercise/Exercise');
          return { element: <RequireSession><Exercise /></RequireSession> };
        },
      },
      { path: '*', element: <Navigate to="/hoje" replace /> },
    ],
  },
]);
