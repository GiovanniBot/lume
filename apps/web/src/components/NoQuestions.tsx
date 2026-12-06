import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import type { DataStore, ImportResult } from '../data/DataStore';
import { LumeMascot } from './mascot/LumeMascot';
import { SamplePackButton } from './SamplePackButton';

/** Where the questions come from, and the one action that brings the first ones (Hoje and an empty review). */
export function NoQuestions({
  store,
  onSampleLoaded,
  nudge,
  mascot = true,
}: {
  store: DataStore;
  onSampleLoaded: (result: ImportResult) => void;
  /** A line about what to ask the agent first (Hoje). */
  nudge?: ReactNode;
  /** Off where the screen already has its mascot (Hoje): one flame per context. */
  mascot?: boolean;
}) {
  return (
    <Card tone="highlight">
      {mascot && <LumeMascot state="oi" size={80} />}
      <h2>Ainda não há perguntas para você</h2>
      <p className="text-muted-foreground">
        {store.mode === 'cloud'
          ? 'Quem cria as perguntas é o seu agente (ChatGPT ou Claude). Conecte ele ao Lume e peça para te ensinar um assunto.'
          : 'No modo local, as perguntas chegam num pacote: um arquivo do Lume com perguntas prontas. Para conhecer o app, carregue as de exemplo.'}
      </p>
      {nudge}
      {store.mode === 'local' && <SamplePackButton store={store} onLoaded={onSampleLoaded} />}
      <Link
        to={store.mode === 'cloud' ? '/configuracoes/agente' : '/configuracoes/agente#pacote'}
        className="inline-flex min-h-11 items-center gap-2 self-start font-bold no-underline hover:underline"
      >
        {store.mode === 'cloud' ? 'Conectar o agente' : 'Importar um pacote'}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </Card>
  );
}
