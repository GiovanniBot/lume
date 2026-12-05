import { useSyncExternalStore } from 'react';

/** Chromium's install prompt event (not in the DOM typings yet). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'lume.installHintDismissed';

let deferred: BeforeInstallPromptEvent | null = null;
let dismissed = readDismissed();
const listeners = new Set<() => void>();

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function notify() {
  for (const listener of listeners) listener();
}

/**
 * Starts listening for the browser's "this app can be installed" signal. Called once from main.tsx,
 * before React renders, because the event may fire early and only once.
 */
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault(); // we show our own, quieter hint
    deferred = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const canInstall = () => deferred !== null && !dismissed;

/** Whether to show "Instalar o Lume", and the two actions of the hint. */
export function useInstallPrompt() {
  const available = useSyncExternalStore(subscribe, canInstall, () => false);
  return {
    available,
    async install() {
      if (!deferred) return;
      const event = deferred;
      deferred = null;
      notify();
      await event.prompt();
    },
    dismiss() {
      dismissed = true;
      try {
        localStorage.setItem(DISMISSED_KEY, '1');
      } catch {
        // Private mode: the hint just comes back next time.
      }
      notify();
    },
  };
}
