import type { Box } from './types';

export type MasteryColor = 'grey' | 'red' | 'yellow' | 'green';

/** grey = no questions yet; red = box 0–1; yellow = box 2–3; green = box 4–5. */
export function masteryColor(activeQuestions: number, box: Box | undefined): MasteryColor {
  if (activeQuestions === 0) return 'grey';
  const current = box ?? 0;
  if (current <= 1) return 'red';
  if (current <= 3) return 'yellow';
  return 'green';
}
