import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const cardVariants = cva('flex flex-col gap-3 rounded-xl border border-border p-6', {
  variants: {
    /** `raised` sits one step above the page; `glow` gets the amber halo for the main call to action. */
    tone: {
      default: 'bg-card',
      raised: 'bg-raised',
      glow: 'border-primary/35 bg-glow',
    },
  },
  defaultVariants: { tone: 'default' },
});

interface CardProps extends HTMLAttributes<HTMLElement>, VariantProps<typeof cardVariants> {
  as?: 'section' | 'div' | 'article';
}

function Card({ tone, as: Tag = 'section', className, ...props }: CardProps) {
  return <Tag data-slot="card" className={cn(cardVariants({ tone }), className)} {...props} />;
}

export { Card, cardVariants };
