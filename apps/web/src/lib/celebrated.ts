import { useEffect, useState } from 'react';

const KEY = 'lume:celebrated';
/** Enough for a day of sessions; the oldest go first. */
const KEPT = 50;

function read(): string[] {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function wasCelebrated(id: string): boolean {
  return read().includes(id);
}

export function markCelebrated(id: string): void {
  const seen = read();
  if (seen.includes(id)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify([...seen, id].slice(-KEPT)));
  } catch {
    // No storage: it may celebrate again after a reload, which is harmless.
  }
}

/**
 * Whether this mount is the first to celebrate `id` (a review session) in this tab: a rerender or a reload shows
 * the celebration still instead of playing it again. Read once per mount; recorded after it shows.
 */
export function useFirstCelebration(id: string): boolean {
  const [first] = useState(() => !wasCelebrated(id));
  useEffect(() => markCelebrated(id), [id]);
  return first;
}
