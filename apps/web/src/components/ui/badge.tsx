import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

// Small uppercase pills: the concept of a question, "De novo, para fixar", "Sem conta".
const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-3 py-0.5 text-xs font-extrabold tracking-[0.04em] whitespace-nowrap uppercase',
  {
    variants: {
      variant: {
        default: 'bg-accent text-accent-foreground',
        outline: 'border border-border bg-card text-muted-foreground',
        success: 'bg-mastery-green/12 text-success',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

function Badge({ className, variant, ...props }: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
