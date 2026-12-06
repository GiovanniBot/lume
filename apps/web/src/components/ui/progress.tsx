import { Progress as ProgressPrimitive } from 'radix-ui';
import type { ComponentProps, CSSProperties } from 'react';
import { cn } from '@/lib/utils';

interface ProgressProps extends ComponentProps<typeof ProgressPrimitive.Root> {
  /** Adds the glow (dark theme), for the progress that is the focus of the screen (the review). */
  glow?: boolean;
  indicatorClassName?: string;
}

/**
 * A bar in the action colour that fills from the left. The fill grows in width, so its gradient spans what is done,
 * and it grows from empty when it first appears.
 */
function Progress({ className, indicatorClassName, value, max = 100, glow = false, ...props }: ProgressProps) {
  const percent = max > 0 ? ((value ?? 0) / max) * 100 : 0;
  return (
    <ProgressPrimitive.Root
      data-slot="progress"
      value={value}
      max={max}
      className={cn('relative h-2 w-full overflow-hidden rounded-full bg-mastery-grey/45', className)}
      {...props}
    >
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn(
          'h-full w-(--progress) rounded-[inherit] bg-primary transition-[width] duration-250 ease-lume starting:w-0',
          glow && 'shadow-glow-bar',
          indicatorClassName,
        )}
        style={{ '--progress': `${percent}%` } as CSSProperties}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };
