import { createContext, useContext, useSyncExternalStore } from 'react';

/**
 * "Animações do mascote" in Configurações: on by default, kept on this device only. Reduced motion on the device turns
 * them off whatever this says (LumeMascot checks both).
 */
export const MASCOT_MOTION_KEY = 'lume:mascot-motion';

const listeners = new Set<() => void>();

export function readMascotMotion(): boolean {
  try {
    return localStorage.getItem(MASCOT_MOTION_KEY) !== 'off';
  } catch {
    return true;
  }
}

let memory: boolean | null = null;
const read = () => memory ?? readMascotMotion();

export function setMascotMotion(on: boolean): void {
  try {
    if (on) localStorage.removeItem(MASCOT_MOTION_KEY);
    else localStorage.setItem(MASCOT_MOTION_KEY, 'off');
  } catch {
    // Storage unavailable: the choice holds for this visit.
  }
  memory = on;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== MASCOT_MOTION_KEY) return;
    memory = null;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The device setting, as stored (not counting reduced motion). */
export function useMascotMotionSetting(): boolean {
  return useSyncExternalStore(subscribe, read, () => true);
}

/**
 * Whether mascots may animate below this point. `null` (the default) means "use the device setting"; a provider
 * can force them still, e.g. a preview, or a test.
 */
export const MascotMotionContext = createContext<boolean | null>(null);

/** The global pause: the context when set, else the device setting. */
export function useMascotMotionAllowed(): boolean {
  const forced = useContext(MascotMotionContext);
  const setting = useMascotMotionSetting();
  return forced ?? setting;
}
