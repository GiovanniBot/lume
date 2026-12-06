import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import type { DataStore } from '../data/DataStore';
import { SamplePackButton } from './SamplePackButton';

/** Where the questions come from, and the one action that brings the first ones (Hoje and an empty review). */
export function NoQuestions({ store, onSampleLoaded }: { store: DataStore; onSampleLoaded: (added: number) => void }) {
  return (
    <Card tone="glow">
      <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
        <Sparkles size={28} />
      </span>
      <h2>Ainda não há perguntas para você</h2>
      <p className="text-muted-foreground">
        {store.mode === 'cloud'
          ? 'Quem cria as perguntas é o seu agente (ChatGPT ou Claude). Conecte ele ao Lume e peça para te ensinar um assunto.'
          : 'Com uma conta, quem cria as perguntas é o seu agente. Para conhecer o app agora, carregue as de exemplo.'}
      </p>
      {store.mode === 'local' && <SamplePackButton store={store} onLoaded={onSampleLoaded} />}
      <Link
        to="/agente"
        className="inline-flex min-h-11 items-center gap-2 self-start font-bold no-underline hover:underline"
      >
        {store.mode === 'cloud' ? 'Conectar o agente' : 'Como funciona o agente'}
        <ArrowRight size={18} aria-hidden />
      </Link>
    </Card>
  );
}
