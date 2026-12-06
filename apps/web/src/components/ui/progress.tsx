import { Progress as ProgressPrimitive } from 'radix-ui';
import type { ComponentProps, CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface ProgressProps extends ComponentProps<typeof ProgressPrimitive.Root> {
  /** Adds the amber glow, for the progress that is the focus of the screen (the review). */
  glow?: boolean;
  indicatorClassName?: string;
}

/**
 * An amber bar that fills from the left. The fill grows in width, so its gradient spans what is done,
 * and it grows from empty when it first appears.
 */
function Progress({ className, indicatorClassName, value, max = 100, glow = false, ...props }: ProgressProps) {
  const percent = max > 0 ? ((value ?? 0) / max) * 100 : 0;
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      max={max}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-raised', className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          'h-full w-(--progress) rounded-[inherit] bg-linear-to-r from-primary-strong to-primary transition-[width] duration-250 ease-lume starting:w-0',
          glow && 'shadow-[0_0_10px_rgb(255_179_71/0.6)]',
          indicatorClassName,
        )}
        style={{ '--progress': `${percent}%` } as CSSProperties}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };
