import { motion } from 'motion/react';
import { Logo } from './Logo';
import { Button } from './Button';
import styles from './Status.module.css';

/** Shown while a screen loads: the flame breathing softly. */
export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className={styles.center} role="status">
      <motion.span
        animate={{ opacity: [0.5, 1, 0.5], scale: [0.96, 1, 0.96] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Logo size={44} />
      </motion.span>
      <span className="visually-hidden">{label}</span>
    </div>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.center} role="alert">
      <p className="muted">Não conseguimos carregar agora.</p>
      <Button variant="secondary" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

/** One-line feedback under a form or action. */
export function Notice({ tone, children }: { tone: 'success' | 'error'; children: string }) {
  return (
    <motion.p
      role={tone === 'error' ? 'alert' : 'status'}
      className={tone === 'error' ? styles.error : styles.success}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      {children}
    </motion.p>
  );
}
