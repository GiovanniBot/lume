import { Flame } from 'lucide-react';
import { motion } from 'motion/react';
import styles from './StreakFlame.module.css';

/** The streak: a flame that glows when there is one, grey when there isn't. */
export function StreakFlame({ days }: { days: number }) {
  const lit = days > 0;
  return (
    <div
      className={[styles.streak, lit && styles.lit].filter(Boolean).join(' ')}
      aria-label={lit ? `Sequência de ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Nenhuma sequência ainda'}
      role="img"
    >
      <motion.span
        className={styles.icon}
        // Re-mounts (and pulses) whenever the number changes.
        key={days}
        initial={lit ? { scale: 0.7 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 12 }}
      >
        <Flame size={22} fill={lit ? 'currentColor' : 'none'} aria-hidden />
      </motion.span>
      <span className={styles.days}>{days}</span>
    </div>
  );
}
