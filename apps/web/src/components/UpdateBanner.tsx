import { RefreshCw, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/components/ui/button';

const CHECK_FOR_UPDATES_MS = 60 * 60 * 1000;

/** Registers the service worker; says when the app works offline and when a new version is ready. */
export function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Long-lived tabs and installed apps: look for a new version once an hour.
      if (registration) setInterval(() => void registration.update(), CHECK_FOR_UPDATES_MS);
    },
  });

  // "Pronto para usar sem internet" is good news, not a task: it goes away by itself.
  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => setOfflineReady(false), 5000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, setOfflineReady]);

  return (
    <AnimatePresence>
      {(needRefresh || offlineReady) && (
        <motion.div
          className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] left-1/2 z-60 flex min-h-14 w-[calc(100%-2rem)] max-w-[448px] -translate-x-1/2 items-center gap-3 rounded-xl border border-primary/35 bg-raised py-2 pr-2 pl-4 shadow-float lg:top-auto lg:bottom-28 lg:left-4 lg:w-56 lg:translate-x-0 lg:flex-wrap lg:p-3"
          role="status"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.2 }}
        >
          {needRefresh ? (
            <>
              <RefreshCw size={18} aria-hidden className="flex-none text-primary" />
              <span className="flex-1 text-sm font-bold lg:basis-[calc(100%-2.5rem)]">Há uma versão nova do Lume.</span>
              <Button size="sm" className="lg:flex-1" onClick={() => void updateServiceWorker(true)}>
                Atualizar
              </Button>
              <Button variant="ghost" size="icon-sm" className="size-11 rounded-full text-muted-foreground" onClick={() => setNeedRefresh(false)} aria-label="Depois">
                <X size={18} />
              </Button>
            </>
          ) : (
            <>
              <WifiOff size={18} aria-hidden className="flex-none text-primary" />
              <span className="flex-1 text-sm font-bold">Pronto: o Lume já abre sem internet.</span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
