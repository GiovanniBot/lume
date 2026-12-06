import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Logo } from './Logo';

/** Shown while a full-screen moment loads: the flame breathing softly. */
export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-4 text-center" role="status">
      <motion.span
        animate={{ opacity: [0.5, 1, 0.5], scale: [0.96, 1, 0.96] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <Logo size={44} />
      </motion.span>
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Shown while a tab loads: the shape of a tab screen (title and cards), softly pulsing. */
export function TabSkeleton({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div className="flex flex-col gap-4 px-4 pt-8 pb-6" role="status">
      <Skeleton className="mb-2 h-9 w-40 rounded-lg" />
      <Skeleton className="h-52" />
      <Skeleton className="h-32" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-4 text-center" role="alert">
      <p className="text-muted-foreground">Não conseguimos carregar agora.</p>
      <Button variant="secondary" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  );
}

/** One-line feedback under a form or action. */
export function Notice({ tone, children }: { tone: 'success' | 'error'; children: string }) {
  return (
    <motion.p
      role={tone === 'error' ? 'alert' : 'status'}
      className={tone === 'error' ? 'text-sm font-semibold text-destructive' : 'text-sm font-semibold text-success'}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
    >
      {children}
    </motion.p>
  );
}
