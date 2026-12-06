import { motion } from 'motion/react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { LumeMascot } from './mascot/LumeMascot';

/** Shown while a full-screen moment loads: the mascot getting things ready ("carregando"), and what is happening. */
export function Loading({ label = 'Preparando…' }: { label?: string }) {
  return (
    <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-3 text-center" role="status">
      <LumeMascot state="carregando" size={72} />
      <p className="text-sm font-bold text-muted-foreground">{label}</p>
    </div>
  );
}

/**
 * Shown while a tab loads: the shape of a tab screen (title and cards), softly pulsing. It sits where `Screen`
 * will (pass the same wide-screen width, e.g. `lg:max-w-[1040px]`), so nothing jumps when the page arrives.
 */
export function TabSkeleton({ label = 'Carregando…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-4 px-4 pt-8 pb-6 lg:mx-auto lg:max-w-[880px] lg:px-10 lg:pt-12', className)} role="status">
      <Skeleton className="mb-2 h-9 w-40 rounded-lg" />
      <Skeleton className="h-52" />
      <Skeleton className="h-32" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Loading failed (most often the connection): the mascot "sem rede", what to check, and a way to try again. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-3 px-4 text-center" role="alert">
      <LumeMascot state="sem-rede" size={80} />
      <div className="flex flex-col gap-1">
        <p className="font-bold">Não conseguimos carregar agora.</p>
        <p className="text-muted-foreground">Confira sua conexão.</p>
      </div>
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
