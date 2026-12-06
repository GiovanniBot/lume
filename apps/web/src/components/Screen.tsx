import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ScreenProps {
  title: string;
  subtitle?: ReactNode;
  /** Something on the right of the title, like the streak. */
  aside?: ReactNode;
  /** Something on the left of the title, like Hoje's mascot. */
  leading?: ReactNode;
  children: ReactNode;
  /** Width on wide screens, e.g. `lg:max-w-[1040px]` (default 880 px). */
  className?: string;
}

/** Layout of a tab screen: a heading and a column of content. */
export function Screen({ title, subtitle, aside, leading, children, className }: ScreenProps) {
  return (
    <div className={cn('flex flex-col gap-4 px-4 pt-8 pb-6 lg:mx-auto lg:max-w-[880px] lg:px-10 lg:pt-12', className)}>
      <header className="mb-2 flex items-start justify-between gap-4">
        {leading}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1>{title}</h1>
          {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {children}
    </div>
  );
}
