import type { ReactNode } from 'react';
import styles from './Screen.module.css';

interface ScreenProps {
  title: string;
  subtitle?: ReactNode;
  /** Something on the right of the title, like the streak flame. */
  aside?: ReactNode;
  children: ReactNode;
}

/** Layout of a tab screen: a heading and a column of content. */
export function Screen({ title, subtitle, aside, children }: ScreenProps) {
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.titles}>
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {children}
    </div>
  );
}
