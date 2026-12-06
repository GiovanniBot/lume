import { Switch as SwitchPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** 52×32 track; the action colour when on, the knob slides across. */
function Switch({ className, ...props }: ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'peer inline-flex h-8 w-[52px] shrink-0 items-center rounded-full border border-border bg-background p-[3px] transition-[background-color,border-color] duration-200 ease-lume',
        'focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45',
        'data-[state=checked]:border-primary data-[state=checked]:bg-primary',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-6 rounded-full bg-muted-foreground transition-[translate,background-color] duration-250 ease-[cubic-bezier(0.3,1.4,0.5,1)] data-[state=checked]:translate-x-5 data-[state=checked]:bg-primary-foreground"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
