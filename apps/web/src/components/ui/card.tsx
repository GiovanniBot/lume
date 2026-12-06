import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

// Cards: 20 px radius, 16 px padding on phones and 24 px from tablets up.
const cardVariants = cva('flex flex-col gap-3 rounded-xl border border-border p-4 md:p-6', {
  variants: {
    /**
     * `raised` sits one step off the page (secondary information); `highlight` is the one highlighted card of a
     * screen, the one holding the main call to action (peach in light, mel-tinted in dark). One per screen.
     */
    tone: {
      default: 'bg-card',
      raised: 'bg-raised',
      highlight: 'border-highlight-border surface-highlight',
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
