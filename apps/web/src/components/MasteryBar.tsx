import type { MasteryColor } from '@lume/core';
import { motion } from 'motion/react';
import styles from './MasteryBar.module.css';

const ORDER: MasteryColor[] = ['green', 'yellow', 'red', 'grey'];

/** Overall progress as one bar split by mastery colour, green first. */
export function MasteryBar({ counts }: { counts: Record<MasteryColor, number> }) {
  const total = ORDER.reduce((sum, color) => sum + counts[color], 0) || 1;
  return (
    <div className={styles.bar} aria-hidden>
      {ORDER.map((color) =>
        counts[color] > 0 ? (
          <motion.span
            key={color}
            className={styles.segment}
            data-color={color}
            initial={{ flexGrow: 0 }}
            animate={{ flexGrow: counts[color] / total }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          />
        ) : null,
      )}
    </div>
  );
}
