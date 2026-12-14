import type { JournalEntry } from '@lume/core';

export interface JournalDay {
  /** The local day, `YYYY-MM-DD`. */
  key: string;
  /** "Hoje", "Ontem", "12 de dezembro" (with the year when it is not this year's). */
  label: string;
  entries: JournalEntry[];
}

/** The day of `date` in the device's time zone, `YYYY-MM-DD`. */
function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** How a day reads above its entries, relative to `now`. */
export function journalDayLabel(timestamp: string, now: Date): string {
  const date = new Date(timestamp);
  const key = localDayKey(date);
  if (key === localDayKey(now)) return 'Hoje';
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (key === localDayKey(yesterday)) return 'Ontem';
  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat('pt-BR', sameYear ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

/** The entries (newest first, as listed) grouped by local day, the newest day first. */
export function groupByDay(entries: readonly JournalEntry[], now: Date): JournalDay[] {
  const days: JournalDay[] = [];
  for (const entry of entries) {
    const key = localDayKey(new Date(entry.createdAt));
    const last = days.at(-1);
    if (last?.key === key) last.entries.push(entry);
    else days.push({ key, label: journalDayLabel(entry.createdAt, now), entries: [entry] });
  }
  return days;
}
