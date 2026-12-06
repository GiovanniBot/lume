import { motion, useReducedMotion } from 'motion/react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { STAGES, type Stage } from '../../lib/evolution';
import { LumeMascot } from './LumeMascot';

/** Four sparks around the mascot, in the palette's illustration colours (positions in % of the box). */
const SPARKS = [
  { left: '8%', top: '22%', size: 18, color: 'var(--lume-laranja)', delay: 0.25 },
  { left: '84%', top: '12%', size: 22, color: 'var(--lume-coral)', delay: 0.35 },
  { left: '88%', top: '62%', size: 14, color: 'var(--lume-laranja)', delay: 0.45 },
  { left: '4%', top: '70%', size: 12, color: 'var(--lume-coral)', delay: 0.55 },
];

/**
 * "Sua chama evoluiu!": shown once when the learner's flame reaches a new stage, wherever they are (Hoje, or the
 * end of a review). The new stage's mascot plays its entrance, with a few sparks around it. "Continuar" (or Escape)
 * marks it celebrated for good on this device.
 */
export function EvolutionCelebration({ stage, onDone }: { stage: Stage | null; onDone: () => void }) {
  const reduce = useReducedMotion();
  return (
    <AlertDialog open={stage !== null} onOpenChange={(open) => !open && onDone()}>
      {stage && (
        <AlertDialogContent className="items-center text-center" onEscapeKeyDown={onDone}>
          <div className="relative grid size-[184px] place-items-center">
            <span className="absolute inset-3 rounded-full bg-halo" aria-hidden />
            {SPARKS.map((spark) => (
              <motion.svg
                key={spark.left}
                viewBox="-12 -15 24 30"
                width={spark.size}
                height={spark.size}
                className="absolute"
                style={{ left: spark.left, top: spark.top, fill: spark.color }}
                initial={reduce ? false : { scale: 0, rotate: -40, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 380, damping: 14, delay: spark.delay }}
                aria-hidden
              >
                <path d="M0-15Q2-2 12 0Q2 2 0 15Q-2 2-12 0Q-2-2 0-15" />
              </motion.svg>
            ))}
            <LumeMascot state={stage.mascot} size={160} eventKey={`estagio-${stage.level}`} className="relative" />
          </div>
          <p className="text-sm font-bold text-muted-foreground">
            Sua chama evoluiu · nível {stage.level} de {STAGES.length}
          </p>
          <AlertDialogTitle className="text-[1.75rem] leading-tight">{stage.name}</AlertDialogTitle>
          <AlertDialogDescription>{stage.copy}. Seu progresso fica guardado, mesmo se você der uma pausa.</AlertDialogDescription>
          <AlertDialogAction asChild>
            <Button className="mt-2 w-full" onClick={onDone} autoFocus>
              Continuar
            </Button>
          </AlertDialogAction>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}
