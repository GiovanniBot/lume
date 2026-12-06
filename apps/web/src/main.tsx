import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './app/router';
import { createStore } from './data/createStore';
import { StoreProvider } from './data/StoreProvider';
import { watchAppearance } from './lib/appearance';
import { captureInstallPrompt } from './lib/install';
import './styles/fonts';
import './styles/index.css';

// Before anything awaits: the browser may offer installation right away, and only once.
captureInstallPrompt();
// The theme was applied by index.html before the first paint; from here on it follows the system and Perfil.
watchAppearance();

const store = await createStore(import.meta.env);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider store={store}>
      <RouterProvider router={router} />
    </StoreProvider>
  </StrictMode>,
);
