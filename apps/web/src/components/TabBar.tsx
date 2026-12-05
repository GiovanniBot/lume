import { motion } from 'motion/react';
import { NavLink } from 'react-router';
import styles from './TabBar.module.css';
import { TABS } from './tabs';

export function TabBar() {
  return (
    <nav className={styles.bar} aria-label="Navegação principal">
      {TABS.map(({ path, label, icon: Icon }) => (
        <NavLink key={path} to={path} className={styles.tab}>
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId="tab-highlight"
                  className={styles.highlight}
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <Icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden />
              <span className={styles.label}>{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
