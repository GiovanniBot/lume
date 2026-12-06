import type { MasteryColor } from '@lume/core';

/** Mastery colours as Tailwind classes: green glows a little in the dark theme, the others are flat. */
export const MASTERY_BG: Record<MasteryColor, string> = {
  green: 'bg-mastery-green dark:shadow-[0_0_10px_color-mix(in_srgb,var(--mastery-green)_50%,transparent)]',
  yellow: 'bg-mastery-yellow',
  red: 'bg-mastery-red',
  grey: 'bg-mastery-grey',
};
