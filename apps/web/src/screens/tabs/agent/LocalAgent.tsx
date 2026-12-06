import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { SamplePackButton } from '../../../components/SamplePackButton';
import { Notice } from '../../../components/Status';
import type { LocalDataStore } from '../../../data/DataStore';
import { samplePackMessage } from '../../../lib/format';

/**
 * Local mode has no accounts, so no agent can write here: say where it works and let the learner try
 * the app with the sample questions.
 */
export function LocalAgent({ store }: { store: LocalDataStore }) {
  const [message, setMessage] = useState<string | null>(null);
  return (
    <Card tone="glow" className="lg:col-span-2">
      <span className="grid size-[52px] place-items-center rounded-full bg-accent text-primary" aria-hidden>
        <Sparkles size={28} />
      </span>
      <h2>Seu agente ensina quando você tem uma conta</h2>
      <p className="text-muted-foreground lg:max-w-[60ch]">
        Na versão com conta do Lume, o ChatGPT ou o Claude vira seu tutor e as perguntas chegam aqui sozinhas. Este Lume
        está no modo local, sem contas, mas dá para conhecer o app com perguntas de exemplo.
      </p>
      <div className="flex flex-col gap-3 lg:max-w-sm">
        <SamplePackButton store={store} onLoaded={(added) => setMessage(samplePackMessage(added))} />
        {message && <Notice tone="success">{message}</Notice>}
      </div>
    </Card>
  );
}
