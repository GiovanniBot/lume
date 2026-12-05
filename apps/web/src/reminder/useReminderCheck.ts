import { useEffect } from 'react';
import { useStore } from '../data/storeContext';
import { checkReminder, syncReminder } from './notifications';

const CHECK_EVERY_MS = 60 * 1000;

/**
 * While the app is open: refresh the device's reminder data, then check now, every minute
 * and whenever the app comes back to the screen. Without a push server this is how the
 * reminder reaches the learner.
 */
export function useReminderCheck() {
  const store = useStore();
  useEffect(() => {
    let synced = false;
    const check = () => {
      if (synced) checkReminder().catch(() => undefined);
    };
    syncReminder(store)
      .then(() => {
        synced = true;
        check();
      })
      .catch(() => undefined);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [store]);
}
