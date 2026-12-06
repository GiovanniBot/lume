import { motion } from 'motion/react';
import { NavLink } from 'react-router';
import { useStudyData } from '../data/useStudyData';
import { planToday } from '../lib/today';
import { InstallHint } from './InstallHint';
import { Logo } from './Logo';
import { StreakFlame } from './StreakFlame';
import { TABS } from './tabs';

/** The navigation on wide screens (≥ 1024 px): logo, the four destinations, the streak at the bottom. */
export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-10 hidden w-64 flex-col border-r border-border bg-background px-4 pt-7 pb-5 lg:flex">
      <NavLink to="/hoje" className="mb-8 self-start rounded-lg px-3 py-1 text-foreground no-underline" aria-label="Lume, ir para Hoje">
        <Logo size={30} withName />
      </NavLink>
      <nav className="flex flex-col gap-1" aria-label="Navegação principal">
        {TABS.map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className="group relative flex min-h-11 items-center gap-3 rounded-lg px-3 font-bold text-muted-foreground no-underline transition-colors duration-200 ease-lume hover:bg-card hover:text-foreground aria-[current=page]:text-primary aria-[current=page]:hover:bg-transparent"
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-highlight"
                    className="absolute inset-0 rounded-lg bg-accent"
                    transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                  />
                )}
                <Icon size={20} strokeWidth={isActive ? 2.4 : 2} className="relative" aria-hidden />
                <span className="relative">{label}</span>
              </>
            )}
          </NavLink>
        ))}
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
  const { streak } = planToday(data.data, new Date());
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <StreakFlame days={streak} />
      <p className="text-sm leading-tight text-muted-foreground">
        {streak === 0 ? 'Revise hoje para acender a chama.' : streak === 1 ? '1 dia de estudo' : `${streak} dias seguidos`}
      </p>
    </div>
  );
}
