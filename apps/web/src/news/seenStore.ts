import type { Timestamp } from '@lume/core';
import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';

/**
 * What the learner already saw of what their agent sent ("Novidades" on Hoje), per user, kept only on this
 * device: a "seen up to" time, plus the ids seen one by one since then (an exercise opened, a question
 * answered). A database of its own, like the tutor's (`lume-ai`); "Sair" and "Apagar meus dados"
 * delete it (`clearNewsDeviceData`), so the next visit starts from the first-visit window again.
 */
export interface SeenRecord {
  /** Everything created up to this instant was seen; `null` before the first time anything was. */
  seenAt: Timestamp | null;
  /** Items created after `seenAt` that were seen one by one. */
  seenIds: string[];
}

interface NewsDB extends DBSchema {
  seen: { key: string; value: SeenRecord };
}

export const NEWS_DB_NAME = 'lume-news';

/** How many one-by-one ids are kept; the oldest go first (`markAllSeen` clears them all anyway). */
const SEEN_IDS_KEPT = 500;

const EMPTY: SeenRecord = { seenAt: null, seenIds: [] };

let opening: Promise<IDBPDatabase<NewsDB>> | null = null;
let openName = NEWS_DB_NAME;

function db(): Promise<IDBPDatabase<NewsDB>> {
  opening ??= openDB<NewsDB>(openName, 1, {
    upgrade(database) {
      database.createObjectStore('seen');
    },
    // Another tab deleting the database (sign out) must not be blocked by this connection.
    blocking() {
      void close();
    },
  });
  return opening;
}

async function close() {
  const current = opening;
  opening = null;
  if (current) (await current).close();
}

/** Tests only: use another database name. */
export async function setNewsDatabaseName(name: string): Promise<void> {
  await close();
  openName = name;
}

type Listener = (userId: string, record: SeenRecord) => void;
const listeners = new Set<Listener>();

/** Called after every change made in this tab (an opened exercise, an answered question, the sample pack). */
export function onSeenChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function isRecord(value: unknown): value is SeenRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (record.seenAt === null || typeof record.seenAt === 'string') && Array.isArray(record.seenIds);
}

export async function readSeen(userId: string): Promise<SeenRecord> {
  const value = await (await db()).get('seen', userId);
  return isRecord(value) ? { seenAt: value.seenAt, seenIds: [...value.seenIds] } : { ...EMPTY, seenIds: [] };
}

async function write(userId: string, change: (current: SeenRecord) => SeenRecord): Promise<SeenRecord> {
  const database = await db();
  const tx = database.transaction('seen', 'readwrite');
  const stored = await tx.store.get(userId);
  const next = change(isRecord(stored) ? stored : EMPTY);
  await tx.store.put(next, userId);
  await tx.done;
  listeners.forEach((listener) => listener(userId, next));
  return next;
}

/** Everything created up to `upTo` is seen (loading the sample pack). Never moves the mark back. */
export function markAllSeen(userId: string, upTo: Timestamp): Promise<SeenRecord> {
  return write(userId, (current) => ({
    seenAt: current.seenAt !== null && current.seenAt > upTo ? current.seenAt : upTo,
    seenIds: [],
  }));
}

/**
 * Some items were seen one by one. `firstVisitCutoff` becomes the mark when there is none yet, so the
 * first-visit window stops sliding once the learner has seen something.
 */
export function markSeen(userId: string, ids: readonly string[], firstVisitCutoff: Timestamp): Promise<SeenRecord> {
  return write(userId, (current) => {
    const seenIds = [...new Set([...current.seenIds, ...ids])].slice(-SEEN_IDS_KEPT);
    return { seenAt: current.seenAt ?? firstVisitCutoff, seenIds };
  });
}

/** "Sair" and "Apagar meus dados": what was seen goes, and so does the number on the app icon. */
export async function clearNewsDeviceData(): Promise<void> {
  await close();
  await deleteDB(openName);
  await setAppBadge(0);
}

/** The count on the installed app's icon, where the browser supports it; 0 clears it. */
export async function setAppBadge(count: number): Promise<void> {
  if (typeof navigator === 'undefined') return;
  try {
    if (count > 0 && 'setAppBadge' in navigator) await navigator.setAppBadge(count);
    else if (count === 0 && 'clearAppBadge' in navigator) await navigator.clearAppBadge();
  } catch {
    // Not installed, or not allowed: the card on Hoje is enough.
  }
}
