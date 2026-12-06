/** Times of day as the profile stores them: `HH:MM`, 24 h (the same shape `<input type="time">` gives). */

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Minutes offered by the picker: every 5. */
export const MINUTE_STEP = 5;

/** Common study times offered as one-tap chips. */
export const QUICK_TIMES = ['07:00', '12:00', '19:00', '21:00'] as const;

/** `00` … `23`. */
export const HOURS: readonly string[] = Array.from({ length: 24 }, (_, hour) => pad(hour));

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** The hour and minute of `HH:MM`, or `null` when the value is empty or malformed. */
export function parseTime(value: string | null | undefined): { hour: string; minute: string } | null {
  if (!value || !TIME.test(value)) return null;
  return { hour: value.slice(0, 2), minute: value.slice(3) };
}

/** `HH:MM` from an hour and a minute, both two digits. */
export function formatTime(hour: string, minute: string): string {
  return `${hour}:${minute}`;
}

/**
 * The minutes to list: `00`, `05` … `55`, plus `selected` in its place when it is off that grid
 * (a time saved elsewhere, e.g. `07:42`), so the saved value still shows as chosen.
 */
export function minuteOptions(selected?: string | null): string[] {
  const minutes = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => pad(i * MINUTE_STEP));
  if (!selected || !/^[0-5]\d$/.test(selected) || minutes.includes(selected)) return minutes;
  return [...minutes, selected].sort();
}
