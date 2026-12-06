import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Lume buttons: 48 px tall (44 px at least: thumb-sized), 14 px radius, bold label. The primary one is the action colour
// (ação with white text in light, mel with cacau text in dark). Disabled ones take no pointer events.
const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent text-base font-bold transition-[background-color,border-color,box-shadow,opacity,scale] duration-200 ease-lume active:not-disabled:scale-[0.97] active:not-disabled:duration-150 disabled:pointer-events-none disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground shadow-glow hover:not-disabled:bg-primary-strong',
        secondary: 'border-input/45 bg-raised text-foreground hover:not-disabled:border-input',
        ghost: 'bg-transparent text-primary hover:not-disabled:bg-accent',
        destructive: 'border-destructive/50 bg-transparent text-destructive hover:not-disabled:bg-destructive/10',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-12 px-6',
        sm: 'min-h-11 px-4',
        icon: 'size-12',
        'icon-sm': 'size-10',
      },
    },
    // The ghost button is a quieter, shorter action (still a 44 px touch target).
    compoundVariants: [{ variant: 'ghost', size: 'default', className: 'min-h-11 px-3' }],
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows a spinner in place of the icon and blocks clicks while an action runs. */
  loading?: boolean;
  icon?: ReactNode;
}

function Button({ className, variant, size, asChild = false, loading = false, icon, disabled, type = 'button', children, ...props }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, className }));
  if (asChild) {
    return (
      <Slot.Root data-slot="button" className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      data-slot="button"
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner /> : icon}
      {size === 'icon' || size === 'icon-sm' ? children : <span>{children}</span>}
    </button>
  );
}

function Spinner() {
  return <span className="size-[18px] animate-[spin_700ms_linear_infinite] rounded-full border-2 border-current border-r-transparent" aria-hidden />;
}

export { Button, buttonVariants };
