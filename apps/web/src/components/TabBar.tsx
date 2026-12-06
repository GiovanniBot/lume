import { motion } from 'motion/react';
import { Link, useLocation } from 'react-router';
import { cn } from '@/lib/utils';
import { useNews } from '../data/studyDataContext';
import { AREA_TINTS } from '../lib/identity';
import { NewsDot } from './NewsDot';
import { activeTabIndex, TABS } from './tabs';

/** The bottom navigation on phones and tablets; wide screens use the Sidebar. */
export function TabBar() {
  const { news } = useNews();
  const { pathname } = useLocation();
  const active = activeTabIndex(TABS, pathname);
  const unseen = (news?.count ?? 0) > 0;
  const newExercises = (news?.exercises.length ?? 0) > 0;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-10 mx-auto grid w-full max-w-content auto-cols-fr grid-flow-col md:max-w-[640px] lg:hidden border-t border-border bg-background/88 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] backdrop-blur-md"
      aria-label="Navegação principal"
    >
      {TABS.map((tab, index) => {
        const { path, label, icon: Icon, area } = tab;
        // Inner screens (Configurações, the agent, Anotações under Perfil) keep their tab highlighted.
        const isActive = index === active;
        return (
          <Link
            key={path}
            to={path}
            aria-current={isActive ? 'page' : undefined}
            className="relative flex flex-col items-center gap-0.5 rounded-lg py-2 text-xs font-bold text-muted-foreground no-underline transition-colors duration-200 ease-lume hover:text-foreground aria-[current=page]:text-primary"
          >
            {isActive && (
              <motion.span
                layoutId="tab-highlight"
                className="absolute inset-y-0 inset-x-2 rounded-lg bg-accent"
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative">
              {/* The active item's icon takes its screen's colour; the rest stay muted. */}
              <Icon size={22} strokeWidth={isActive ? 2.4 : 2} className={cn(isActive && AREA_TINTS[area].mark)} aria-hidden />
              <NewsDot show={!isActive && ((unseen && path === '/hoje') || (newExercises && path === '/codigo'))} className="-top-0.5 -right-1" />
            </span>
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
