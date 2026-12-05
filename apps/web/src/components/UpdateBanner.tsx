import { RefreshCw, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './Button';
import styles from './UpdateBanner.module.css';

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
          className={styles.banner}
          role="status"
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.2 }}
        >
          {needRefresh ? (
            <>
              <RefreshCw size={18} aria-hidden className={styles.icon} />
              <span className={styles.text}>Há uma versão nova do Lume.</span>
              <Button className={styles.action} onClick={() => void updateServiceWorker(true)}>
                Atualizar
              </Button>
              <button type="button" className={styles.close} onClick={() => setNeedRefresh(false)} aria-label="Depois">
                <X size={18} />
              </button>
            </>
          ) : (
            <>
              <WifiOff size={18} aria-hidden className={styles.icon} />
              <span className={styles.text}>Pronto: o Lume já abre sem internet.</span>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
