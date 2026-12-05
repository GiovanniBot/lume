import { daysBetween, type Area, type Day } from '@lume/core';

export const AREA_LABELS: Record<Area, string> = {
  js: 'JavaScript',
  ts: 'TypeScript',
  react: 'React',
  web: 'Web',
  git: 'Git',
  craft: 'Ofício',
};

/** "1 conceito", "3 conceitos". */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** When the next review is, in words: "hoje", "amanhã", "em 3 dias", "em 12/01". */
export function relativeDay(day: Day, today: Day): string {
  const days = daysBetween(today, day);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'amanhã';
  if (days < 7) return `em ${days} dias`;
  const [, month, date] = day.split('-');
  return `em ${date}/${month}`;
}
