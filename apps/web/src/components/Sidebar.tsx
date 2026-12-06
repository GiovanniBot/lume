import { motion } from 'motion/react';
import { Link, NavLink, useLocation } from 'react-router';
import { useNews, useStudyData } from '../data/studyDataContext';
import { streakText } from '../lib/format';
import { planToday } from '../lib/today';
import { InstallHint } from './InstallHint';
import { Logo } from './Logo';
import { StreakPill } from './StreakPill';
import { NewsDot } from './NewsDot';
import { isTabActive, TABS } from './tabs';

/** The navigation on wide screens (≥ 1024 px): logo, the destinations, the streak at the bottom. */
export function Sidebar() {
  const { news } = useNews();
  const { pathname } = useLocation();
  const unseen = (news?.count ?? 0) > 0;
  const newExercises = (news?.exercises.length ?? 0) > 0;
  return (
    <aside className="fixed inset-y-0 left-0 z-10 hidden w-64 flex-col border-r border-border bg-background px-4 pt-7 pb-5 lg:flex">
      <NavLink to="/hoje" className="mb-8 self-start rounded-lg px-3 py-1 text-foreground no-underline" aria-label="Lume, ir para Hoje">
        <Logo size={40} withName />
      </NavLink>
      <nav className="flex flex-col gap-1" aria-label="Navegação principal">
        {TABS.map((tab) => {
          const { path, label, icon: Icon } = tab;
          // Inner screens (Configurações under Perfil) keep their tab highlighted.
          const isActive = isTabActive(tab, pathname);
          return (
            <Link
              key={path}
              to={path}
              aria-current={isActive ? 'page' : undefined}
              className="group relative flex min-h-11 items-center gap-3 rounded-lg px-3 font-bold text-muted-foreground no-underline transition-colors duration-200 ease-lume hover:bg-card hover:text-foreground aria-[current=page]:text-primary aria-[current=page]:hover:bg-transparent"
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-highlight"
                  className="absolute inset-0 rounded-lg bg-accent"
                  transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                />
              )}
              <span className="relative">
                <Icon size={20} strokeWidth={isActive ? 2.4 : 2} aria-hidden />
                <NewsDot show={!isActive && ((unseen && path === '/hoje') || (newExercises && path === '/codigo'))} className="-top-0.5 -right-1" />
              </span>
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex flex-col gap-3">
        <InstallHint compact />
        <SidebarStreak />
      </div>
    </aside>
  );
}

function SidebarStreak() {
  const data = useStudyData();
  if (data.status !== 'ready') return null;
  const { streak, hasQuestions } = planToday(data.data, new Date());
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <StreakPill days={streak} />
      <p className="text-sm leading-tight text-muted-foreground">
        {streakText(streak, hasQuestions)}
      </p>
    </div>
  );
}
