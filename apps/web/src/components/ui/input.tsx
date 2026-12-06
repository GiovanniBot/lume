import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'min-h-12 w-full min-w-0 rounded-lg border border-input bg-background px-4 transition-[border-color,box-shadow] duration-200 ease-lume placeholder:text-mastery-grey',
        'focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none',
        'aria-invalid:border-destructive disabled:cursor-not-allowed disabled:opacity-55',
        // The native time picker icon is dark by default; make it visible on the dark background.
        '[&::-webkit-calendar-picker-indicator]:invert-80',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
