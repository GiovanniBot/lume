import { Check } from 'lucide-react';
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { STAGE_ZERO, STAGES } from '../../lib/evolution';
import { scrollBehavior } from '../../lib/motion';
import { useLearnerEvolution } from '../../lib/useEvolution';

/**
 * "Sua chama" (Perfil, `#chama`): the learner's evolution stage, the six-stage path and what the next stage needs.
 * Hoje's mascot links here.
 */
export function FlameCard() {
  const { evolution } = useLearnerEvolution();
  const { hash } = useLocation();

  // Opened from Hoje's mascot: bring the card into view once it is there.
  const ready = evolution !== null;
  useEffect(() => {
    if (ready && hash === '#chama') document.getElementById('chama')?.scrollIntoView({ block: 'start', behavior: scrollBehavior() });
  }, [ready, hash]);

  const level = evolution?.level ?? 0;
  const current = evolution?.current ?? null;
  const shown = current ?? STAGE_ZERO;

  return (
    <Card id="chama" className="scroll-mt-6" aria-labelledby="chama-titulo">
      <h2 id="chama-titulo">Sua chama</h2>
      {!evolution ? (
        <Skeleton className="h-40" />
      ) : (
        <>
          <div className="flex items-center gap-4">
            <LumeMascot state={shown.mascot} size={96} eventKey={`perfil-${level}`} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-sm font-bold text-muted-foreground">{level > 0 ? `Nível ${level} de ${STAGES.length}` : 'Ainda acendendo'}</p>
              <p className="font-display text-xl leading-tight font-bold">{shown.name}</p>
              <p className="text-muted-foreground">{shown.copy}</p>
            </div>
          </div>

          <ol className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-6" aria-label="O caminho da chama">
            {STAGES.map((stage) => {
              const reached = stage.level <= level;
              return (
                <li key={stage.level} className="flex flex-col items-center gap-1 text-center">
                  <span className={cn('relative transition-[filter,opacity] duration-200', !reached && 'opacity-45 grayscale')}>
                    <LumeMascot state={stage.mascot} size={48} motion="off" />
                    {reached && (
                      <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-success text-success-foreground ring-2 ring-card" aria-hidden>
                        <Check size={12} strokeWidth={3} />
                      </span>
                    )}
                  </span>
                  <span className={cn('text-xs font-bold', reached ? 'text-foreground' : 'text-muted-foreground')}>{stage.name}</span>
                  <span className="sr-only">{reached ? ', alcançado' : `, ainda não: ${stage.copy}`}</span>
                </li>
              );
            })}
          </ol>

          {evolution.next && evolution.progress ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm">
                <span className="font-bold">Próximo: {evolution.next.name}.</span>{' '}
                <span className="text-muted-foreground">{evolution.progress.label}</span>
              </p>
              <Progress
                value={Math.round(evolution.progress.fraction * 100)}
                aria-label={`Rumo a ${evolution.next.name}: ${evolution.progress.label}`}
              />
            </div>
          ) : (
            <p className="text-sm font-bold">Você chegou ao último nível. A chama fica com você.</p>
          )}
          <p className="text-sm text-muted-foreground">
            A chama cresce com as revisões, os conceitos dominados no mapa e os exercícios resolvidos. Ela nunca volta de nível.
          </p>
        </>
      )}
    </Card>
  );
}
