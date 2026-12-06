import { motion } from 'motion/react';
import { NavLink } from 'react-router';
import { useNews } from '../data/studyDataContext';
import { NewsDot } from './NewsDot';
import { TABS } from './tabs';

/** The bottom navigation on phones and tablets; wide screens use the Sidebar. */
export function TabBar() {
  const { news } = useNews();
  const unseen = (news?.count ?? 0) > 0;
  const newExercises = (news?.exercises.length ?? 0) > 0;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid w-full max-w-content grid-cols-5 md:max-w-[640px] lg:hidden border-t border-border bg-background/88 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md"
      aria-label="Navegação principal"
    >
      {TABS.map(({ path, label, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          className="relative flex flex-col items-center gap-0.5 rounded-lg py-2 text-xs font-bold text-muted-foreground no-underline transition-colors duration-200 ease-lume hover:text-foreground aria-[current=page]:text-primary"
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId="tab-highlight"
                  className="absolute inset-y-0 inset-x-2 rounded-lg bg-accent"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <span className="relative">
                <Icon size={22} strokeWidth={isActive ? 2.4 : 2} aria-hidden />
                <NewsDot show={!isActive && ((unseen && path === '/hoje') || (newExercises && path === '/codigo'))} className="-top-0.5 -right-1" />
              </span>
              <span className="relative">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
