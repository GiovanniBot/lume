import { localDay, nextReviewDay } from '@lume/core';
import type { DataStore } from '../data/DataStore';
import { REMINDER_SYNC_TAG, remindIfDue, updateReminder, type ShowNotification } from './deviceReminder';

/** Periodic Background Sync is Chromium-only and missing from the DOM typings. */
interface PeriodicSyncManager {
  register(tag: string, options: { minInterval: number }): Promise<void>;
  unregister(tag: string): Promise<void>;
}
type RegistrationWithPeriodicSync = ServiceWorkerRegistration & { periodicSync?: PeriodicSyncManager };

export type ReminderPermission = NotificationPermission | 'unsupported';

export function reminderPermission(): ReminderPermission {
  return typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
}

/** The service worker's registration, if there is one (not in development, not in old browsers). */
async function registration(): Promise<RegistrationWithPeriodicSync | undefined> {
  if (!('serviceWorker' in navigator)) return undefined;
  return (await navigator.serviceWorker.getRegistration()) as RegistrationWithPeriodicSync | undefined;
}

/** Android Chrome only shows notifications through the service worker; elsewhere a plain one works too. */
const showFromWindow: ShowNotification = async (title, options) => {
  if (reminderPermission() !== 'granted') return;
  const reg = await registration();
  if (reg) await reg.showNotification(title, options);
  else new Notification(title, options);
};

/** Copies what the reminder needs from the learner's data to the device. Called when the app opens and after changes. */
export async function syncReminder(store: DataStore): Promise<void> {
  const [profile, questions, mastery, studyDays] = await Promise.all([
    store.getProfile(),
    store.listQuestions(),
    store.listMastery(),
    store.listStudyDays(),
  ]);
  const today = localDay(new Date(), profile.timezone);
  const lastStudiedDay = studyDays.reduce<string | null>((latest, row) => (latest === null || row.day > latest ? row.day : latest), null);
  await updateReminder({
    reminderTime: profile.reminderTime,
    timeZone: profile.timezone,
    nextReviewDay: nextReviewDay(questions, mastery, today),
    lastStudiedDay,
  });
}

/** Checks the reminder from the open app. */
export function checkReminder(): Promise<boolean> {
  return remindIfDue(showFromWindow);
}

/**
 * Asks for permission and turns the reminder on for this device. Where the browser allows
 * (installed app, Chromium), also asks to be woken up a couple of times a day to check.
 */
export async function enableReminder(store: DataStore): Promise<ReminderPermission> {
  if (reminderPermission() === 'unsupported') return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  await updateReminder({ enabled: true });
  await syncReminder(store);
  try {
    await (await registration())?.periodicSync?.register(REMINDER_SYNC_TAG, { minInterval: 12 * 60 * 60 * 1000 });
  } catch {
    // Not allowed here (not installed, or the browser said no): the check on opening still works.
  }
  return permission;
}

export async function disableReminder(): Promise<void> {
  await updateReminder({ enabled: false });
  try {
    await (await registration())?.periodicSync?.unregister(REMINDER_SYNC_TAG);
  } catch {
    // Nothing was registered.
  }
}
