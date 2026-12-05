import type { MasteryColor } from '@lume/core';
import styles from './MasteryDot.module.css';

export function MasteryDot({ color, size = 10 }: { color: MasteryColor; size?: number }) {
  return <span className={styles.dot} data-color={color} style={{ width: size, height: size }} aria-hidden />;
}
