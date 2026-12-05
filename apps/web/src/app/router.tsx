import { Navigate, createBrowserRouter } from 'react-router';
import { NewPassword } from '../screens/auth/NewPassword';
import { ResetPassword } from '../screens/auth/ResetPassword';
import { SignIn } from '../screens/auth/SignIn';
import { SignUp } from '../screens/auth/SignUp';
import { Review } from '../screens/review/Review';
import { Agent } from '../screens/tabs/Agent';
import { ConceptMap } from '../screens/tabs/ConceptMap';
import { Profile } from '../screens/tabs/Profile';
import { Today } from '../screens/tabs/Today';
import { AppShell } from './AppShell';
import { CloudOnly, RedirectIfSignedIn, RequireSession } from './guards';
import { Root } from './Root';

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/entrar', element: <RedirectIfSignedIn><SignIn /></RedirectIfSignedIn> },
      { path: '/criar-conta', element: <CloudOnly><RedirectIfSignedIn><SignUp /></RedirectIfSignedIn></CloudOnly> },
      { path: '/recuperar-senha', element: <CloudOnly><ResetPassword /></CloudOnly> },
      // Reached from the e-mail link, which signs the learner in for this one purpose.
      { path: '/nova-senha', element: <CloudOnly><NewPassword /></CloudOnly> },
      {
        element: <RequireSession><AppShell /></RequireSession>,
        children: [
          { path: '/hoje', element: <Today /> },
          { path: '/mapa', element: <ConceptMap /> },
          { path: '/agente', element: <Agent /> },
          { path: '/perfil', element: <Profile /> },
        ],
      },
      // Full screen, without the tab bar: the review is a focused moment.
      { path: '/revisao', element: <RequireSession><Review /></RequireSession> },
      { path: '*', element: <Navigate to="/hoje" replace /> },
    ],
  },
]);
