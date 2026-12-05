import { localDay, shouldRemind, type ReminderSnapshot } from '@lume/core';
import { openDB } from 'idb';

/**
 * The reminder lives on the device, not in the account: each phone or computer decides on its own
 * whether to notify. Both the app and the service worker read this small database, so a wake-up
 * in the background (Periodic Background Sync) can decide without the app's data layer or network.
 */
const DB_NAME = 'lume-device';
const STORE = 'settings';
const KEY = 'reminder';

/** Tag of the periodic background sync that checks the reminder. */
export const REMINDER_SYNC_TAG = 'lume-lembrete';

const EMPTY: ReminderSnapshot = {
  enabled: false,
  reminderTime: null,
  timeZone: 'UTC',
  nextReviewDay: null,
  lastStudiedDay: null,
  lastNotifiedDay: null,
};

function open() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore(STORE);
    },
  });
}

export async function readReminder(): Promise<ReminderSnapshot> {
  const db = await open();
  try {
    return { ...EMPTY, ...((await db.get(STORE, KEY)) as Partial<ReminderSnapshot> | undefined) };
  } finally {
    db.close();
  }
}

export async function updateReminder(patch: Partial<ReminderSnapshot>): Promise<ReminderSnapshot> {
  const db = await open();
  try {
    const tx = db.transaction(STORE, 'readwrite');
    const next = { ...EMPTY, ...((await tx.store.get(KEY)) as Partial<ReminderSnapshot> | undefined), ...patch };
    await tx.store.put(next, KEY);
    await tx.done;
    return next;
  } finally {
    db.close();
  }
}

export type ShowNotification = (title: string, options: NotificationOptions) => Promise<void>;

/** Shows the daily reminder if it's due now, at most once a day. Returns whether it was shown. */
export async function remindIfDue(show: ShowNotification, now = new Date()): Promise<boolean> {
  const snapshot = await readReminder();
  if (!shouldRemind(snapshot, now)) return false;
  // Mark first: two checks racing (tab + service worker) must not notify twice.
  await updateReminder({ lastNotifiedDay: localDay(now, snapshot.timeZone) });
  await show('Hora de revisar', {
    body: 'Seus conceitos de hoje estão esperando. Leva poucos minutos.',
    icon: '/pwa-192x192.png',
    badge: '/pwa-64x64.png',
    tag: REMINDER_SYNC_TAG,
    data: { url: '/hoje' },
  });
  return true;
}
