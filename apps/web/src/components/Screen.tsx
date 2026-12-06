import type { ReactNode } from 'react';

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
    <div className="flex flex-col gap-4 px-4 pt-8 pb-6">
      <header className="mb-2 flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1>{title}</h1>
          {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {children}
    </div>
  );
}
