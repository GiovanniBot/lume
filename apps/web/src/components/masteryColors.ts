import type { MasteryColor } from '@lume/core';

/** Mastery colours as Tailwind classes: green glows a little, the others are flat. */
export const MASTERY_BG: Record<MasteryColor, string> = {
  green: 'bg-mastery-green shadow-[0_0_10px_rgb(111_207_151/0.5)]',
  yellow: 'bg-mastery-yellow',
  red: 'bg-mastery-red',
  grey: 'bg-mastery-grey',
};
