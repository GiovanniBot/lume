import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AREA_ICONS, AREA_TINTS, type Area } from '../lib/identity';

interface ScreenProps {
  title: string;
  subtitle?: ReactNode;
  /** Something on the right of the title, like the streak. */
  aside?: ReactNode;
  /** Something on the left of the title, like Hoje's mascot. */
  leading?: ReactNode;
  /**
   * Which main screen this is: a small icon disc in its colour beside the title, so each screen is known at a glance
   * (Cor como mapa). Not shown when `leading` already gives the header its face (Hoje's mascot).
   */
  area?: Area;
  children: ReactNode;
  /**
   * An inner screen's way back on phones and tablets, a ghost "‹ Perfil" above the title. Hidden from 1024 px, where
   * the sidebar lists these screens as destinations of their own.
   */
  back?: { to: string; label: string };
  /** Width on wide screens, e.g. `lg:max-w-[1040px]` (default 880 px). */
  className?: string;
}

/** Layout of a tab screen: a heading and a column of content. */
export function Screen({ title, subtitle, aside, leading, area, back, children, className }: ScreenProps) {
  const AreaIcon = area ? AREA_ICONS[area] : undefined;
  return (
    <div className={cn('flex flex-col gap-4 px-4 pt-8 pb-6 lg:mx-auto lg:max-w-[880px] lg:px-10 lg:pt-12', back && 'pt-6 lg:pt-12', className)}>
      {back && (
        <Button asChild variant="ghost" className="-ml-3 self-start lg:hidden">
          <Link to={back.to} className="no-underline">
            <ChevronLeft size={20} aria-hidden />
            {back.label}
          </Link>
        </Button>
      )}
      <header className="mb-2 flex items-start justify-between gap-4">
        {leading ??
          (area && AreaIcon && (
            <span className={cn('grid size-10 flex-none place-items-center rounded-full', AREA_TINTS[area].soft, AREA_TINTS[area].mark)} aria-hidden>
              <AreaIcon size={22} />
            </span>
          ))}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="min-h-[1.2em]">{title}</h1>
          {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {children}
    </div>
  );
}
