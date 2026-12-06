import { WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useRegisterSW } from 'virtual:pwa-register/react';

const CHECK_FOR_UPDATES_MS = 60 * 60 * 1000;

/** Screens where a reload would cut the learner off mid-task: the update waits until they leave or switch away. */
const BUSY_SCREENS = [/^\/revisao/, /^\/exercicio\//];

/**
 * Registers the service worker. A new version applies by itself: the page reloads into it, with no question
 * asked. During a review or an exercise it waits until the learner leaves that screen or the tab goes to the
 * background, so nothing in progress is lost. It also says, once, when the app works offline.
 */
export function UpdateBanner() {
  const { pathname } = useLocation();
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Long-lived tabs and installed apps: look for a new version once an hour.
      if (registration) setInterval(() => void registration.update(), CHECK_FOR_UPDATES_MS);
    },
  });

  useEffect(() => {
    if (!needRefresh) return;
    const apply = () => void updateServiceWorker(true);
    if (!BUSY_SCREENS.some((screen) => screen.test(pathname))) {
      apply();
      return;
    }
    const onHidden = () => {
      if (document.visibilityState === 'hidden') apply();
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, [needRefresh, pathname, updateServiceWorker]);

  // "Pronto para usar sem internet" is good news, not a task: it goes away by itself.
  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => setOfflineReady(false), 5000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, setOfflineReady]);

  return (
    <AnimatePresence>
      {offlineReady && (
        <motion.div
          className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] left-1/2 z-60 flex min-h-14 w-[calc(100%-2rem)] max-w-[448px] -translate-x-1/2 items-center gap-3 rounded-xl border border-primary/35 bg-raised py-2 pr-2 pl-4 shadow-float lg:top-auto lg:bottom-28 lg:left-4 lg:w-56 lg:translate-x-0 lg:flex-wrap lg:p-3"
          role="status"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.2 }}
        >
          <WifiOff size={18} aria-hidden className="flex-none text-primary" />
          <span className="flex-1 text-sm font-bold">Pronto: o Lume já abre sem internet.</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
