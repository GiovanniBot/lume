import { motion } from 'motion/react';
import { Link, NavLink, useLocation } from 'react-router';
import { cn } from '@/lib/utils';
import { useNews, useStudyData } from '../data/studyDataContext';
import { useNotesCount } from '../data/useNotesCount';
import { streakText } from '../lib/format';
import { AREA_TINTS } from '../lib/identity';
import { planToday } from '../lib/today';
import { InstallHint } from './InstallHint';
import { Logo } from './Logo';
import { StreakPill } from './StreakPill';
import { NewsDot } from './NewsDot';
import { activeTabIndex, SIDEBAR_MAIN, SIDEBAR_SECONDARY, type Tab } from './tabs';

/**
 * The navigation on wide screens (≥ 1024 px), not a mirror of the phone tab bar: the logo, the destinations
 * (Anotações included, with its count), then near the bottom the agent and the settings, the install hint and the
 * streak. One item is highlighted, the most specific match, across both groups.
 */
export function Sidebar() {
  const { news } = useNews();
  const { pathname } = useLocation();
  const notes = useNotesCount();
  const unseen = (news?.count ?? 0) > 0;
  const newExercises = (news?.exercises.length ?? 0) > 0;
  const active = activeTabIndex([...SIDEBAR_MAIN, ...SIDEBAR_SECONDARY], pathname);

  function item(tab: Tab, index: number) {
    const { path, label, icon: Icon, area } = tab;
    const isActive = index === active;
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
          {/* The active item's icon takes its screen's colour; the rest stay muted. */}
          <Icon size={20} strokeWidth={isActive ? 2.4 : 2} className={cn(isActive && AREA_TINTS[area].mark)} aria-hidden />
          <NewsDot show={!isActive && ((unseen && path === '/hoje') || (newExercises && path === '/codigo'))} className="-top-0.5 -right-1" />
        </span>
        <span className="relative flex-1">{label}</span>
        {path === '/anotacoes' && notes > 0 && (
          <span className="relative rounded-full bg-raised px-2 py-0.5 text-xs font-extrabold text-muted-foreground tabular-nums">
            <span className="sr-only">: </span>
            {notes}
          </span>
        )}
      </Link>
    );
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-10 hidden w-64 flex-col border-r border-border bg-background px-4 pt-7 pb-5 lg:flex">
      <NavLink to="/hoje" className="mb-8 self-start rounded-lg px-3 py-1 text-foreground no-underline" aria-label="Lume, ir para Hoje">
        <Logo size={40} withName />
      </NavLink>
      <nav className="flex min-h-0 flex-1 flex-col" aria-label="Navegação principal">
        <div className="flex flex-col gap-1">{SIDEBAR_MAIN.map((tab, index) => item(tab, index))}</div>
        <div className="mt-auto flex flex-col gap-1 pt-6">{SIDEBAR_SECONDARY.map((tab, index) => item(tab, SIDEBAR_MAIN.length + index))}</div>
      </nav>
      <div className="mt-4 flex flex-col gap-3">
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
