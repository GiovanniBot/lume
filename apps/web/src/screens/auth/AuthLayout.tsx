import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { Logo } from '../../components/Logo';
import styles from './AuthLayout.module.css';

interface AuthLayoutProps {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}

/** The entry screens: the glowing mark on top, one focused card below. */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <motion.div
      className={styles.layout}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className={styles.content}>
        <div className={styles.brand}>
          <span className={styles.halo} aria-hidden />
          <Logo size={64} />
          <span className={styles.name}>Lume</span>
        </div>
        <div className={styles.heading}>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {children}
      </div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </motion.div>
  );
}
