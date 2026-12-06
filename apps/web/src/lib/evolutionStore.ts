import { useCallback, useSyncExternalStore } from 'react';

/**
 * What this device remembers of the learner's evolution, per user: the highest stage ever shown (so a concept
 * slipping back to yellow never takes a stage away) and the highest stage already celebrated (so each celebration
 * shows once). Kept on the device like what was seen of the news; "Sair" and "Apagar meus dados" clear it.
 */
export interface EvolutionRecord {
  highest: number;
  celebrated: number;
}

const PREFIX = 'lume:evolution:';
const EMPTY: EvolutionRecord = { highest: 0, celebrated: 0 };
const listeners = new Set<() => void>();
const cache = new Map<string, EvolutionRecord>();

function stage(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6 ? value : 0;
}

export function readEvolution(userId: string): EvolutionRecord {
  const cached = cache.get(userId);
  if (cached) return cached;
  let record = EMPTY;
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFIX + userId) ?? 'null') as Partial<EvolutionRecord> | null;
    if (parsed) record = { highest: stage(parsed.highest), celebrated: stage(parsed.celebrated) };
  } catch {
    // Unreadable: start from what the data says.
  }
  cache.set(userId, record);
  return record;
}

function write(userId: string, record: EvolutionRecord) {
  const current = readEvolution(userId);
  if (current.highest === record.highest && current.celebrated === record.celebrated) return;
  cache.set(userId, record);
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(record));
  } catch {
    // No storage: it holds for this visit.
  }
  for (const listener of listeners) listener();
}

/** Records a stage reached (only ever raises the highest). */
export function recordStage(userId: string, level: number): void {
  const current = readEvolution(userId);
  if (level > current.highest) write(userId, { ...current, highest: level });
}

/** Records that stages up to `level` were celebrated, so none of them is celebrated again. */
export function markStageCelebrated(userId: string, level: number): void {
  const current = readEvolution(userId);
  if (level > current.celebrated) write(userId, { highest: Math.max(current.highest, level), celebrated: level });
}

/** "Sair" and "Apagar meus dados": the next learner on this device starts from their own data. */
export function clearEvolutionDeviceData(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {
    // Nothing to clear.
  }
  cache.clear();
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The device's record for a user, updating when it changes. */
export function useEvolutionRecord(userId: string | null): EvolutionRecord {
  const get = useCallback(() => (userId ? readEvolution(userId) : EMPTY), [userId]);
  return useSyncExternalStore(subscribe, get, () => EMPTY);
}
