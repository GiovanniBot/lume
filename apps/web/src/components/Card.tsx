import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

interface CardProps extends HTMLAttributes<HTMLElement> {
  /** `raised` sits one step above the page; `glow` gets the amber halo for the main call to action. */
  tone?: 'default' | 'raised' | 'glow';
  as?: 'section' | 'div' | 'article';
}

export function Card({ tone = 'default', as: Tag = 'section', className, ...rest }: CardProps) {
  return <Tag className={[styles.card, styles[tone], className].filter(Boolean).join(' ')} {...rest} />;
}
