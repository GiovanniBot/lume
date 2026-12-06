import type { MasteryColor } from '@lume/core';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';
import { MASTERY_BG } from './masteryColors';

const ORDER: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

/** Overall progress as one bar split by mastery colour, green first. `className` can make it thinner (`h-1.5`). */
export function MasteryBar({ counts, className }: { counts: Record<MasteryColor, number>; className?: string }) {
  const total = ORDER.reduce((sum, color) => sum + counts[color], 0) || 1;
  return (
    <div className={cn('flex h-2.5 gap-[3px] overflow-hidden rounded-full', className)} aria-hidden>
      {ORDER.map((color) =>
        counts[color] > 0 ? (
          <motion.span
            key={color}
            className={`min-w-1.5 basis-0 ${MASTERY_BG[color]}`}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: counts[color] / total }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ) : null,
      )}
    </div>
  );
}
