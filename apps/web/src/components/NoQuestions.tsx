import { ArrowRight, Sparkles } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import type { DataStore, ImportResult } from '../data/DataStore';
import { SamplePackButton } from './SamplePackButton';

/** Where the questions come from, and the one action that brings the first ones (Hoje and an empty review). */
export function NoQuestions({
  store,
  onSampleLoaded,
  nudge,
}: {
  store: DataStore;
  onSampleLoaded: (result: ImportResult) => void;
  /** A line about what to ask the agent first (Hoje). */
  nudge?: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <Card tone="highlight">
      <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
        {/* The spark lights up once. */}
        <motion.span
          className="grid"
          initial={reduce ? false : { scale: 0.4, rotate: -60, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 320, damping: 13, delay: 0.15 }}
        >
          <Sparkles size={28} />
        </motion.span>
      </span>
      <h2>Ainda não há perguntas para você</h2>
      <p className="text-muted-foreground">
        {store.mode === 'cloud'
          ? 'Quem cria as perguntas é o seu agente (ChatGPT ou Claude). Conecte ele ao Lume e peça para te ensinar um assunto.'
          : 'No modo local, as perguntas chegam num pacote: um arquivo do Lume com perguntas prontas. Para conhecer o app, carregue as de exemplo.'}
      </p>
      {nudge}
      {store.mode === 'local' && <SamplePackButton store={store} onLoaded={onSampleLoaded} />}
      <Link
        to={store.mode === 'cloud' ? '/agente' : '/agente#pacote'}
        className="inline-flex min-h-11 items-center gap-2 self-start font-bold no-underline hover:underline"
      >
        {store.mode === 'cloud' ? 'Conectar o agente' : 'Importar um pacote'}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </Card>
  );
}
