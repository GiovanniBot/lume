import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface DisclosureProps {
  title: string;
  /** One quiet line under the title, visible while closed too. */
  description?: string;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}

/**
 * A section that opens and closes: a card-like heading button (`aria-expanded`) and its content below.
 * The heading wraps the button, so screen readers still find it in the outline.
 */
export function Disclosure({ title, description, defaultOpen = false, children, className }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();
  return (
    <section className={cn('flex flex-col gap-4', className)}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((value) => !value)}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-xl border border-border bg-card px-6 py-3 text-left font-[inherit] text-[length:inherit] leading-[inherit] transition-[border-color] duration-200 ease-lume hover:border-muted-foreground"
        >
          <span className="flex flex-col gap-0.5">
            <span>{title}</span>
            {description && <span className="text-sm leading-normal font-normal text-muted-foreground">{description}</span>}
          </span>
          <ChevronDown
            size={20}
            className={cn('flex-none text-muted-foreground transition-transform duration-200 ease-lume', open && 'rotate-180')}
            aria-hidden
          />
        </button>
      </h2>
      <div id={contentId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
