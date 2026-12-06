import { FileJson, MessageCircle, Upload } from 'lucide-react';
import { Card } from '@/components/ui/card';
import type { LocalDataStore } from '../../../data/DataStore';
import { ConnectCard } from './ConnectCard';
import { PackCard } from './PackCard';

const STEPS = [
  { icon: FileJson, title: 'Configure o Claude', text: 'Com o comando de “Configurar o Claude”. Aqui não há chave nem conta.' },
  {
    icon: MessageCircle,
    title: 'Estude com ele',
    text: 'Peça, por exemplo: “me ensina closures do jeito que eu aprendo”. As perguntas vão para perguntas.lume-pack.json, na pasta lume da sua pasta pessoal.',
  },
  { icon: Upload, title: 'Importe aqui', text: 'Em “Importar pacote”, escolha esse arquivo. Importar de novo só acrescenta o que é novo.' },
];

/**
 * Local mode is for developers running the Lume from the repository (the hosted Lume always has accounts):
 * the agent uses the local server, writes a pack file and the learner imports it here.
 */
export function LocalAgent({ store }: { store: LocalDataStore }) {
  return (
    <>
      <p className="text-muted-foreground lg:col-span-2">
        Modo local: você roda o Lume pelo repositório, sem servidor. O Claude grava as perguntas num arquivo e você
        importa aqui.
      </p>
      <p className="text-sm text-muted-foreground lg:col-span-2">
        Neste modo o agente não vê o seu progresso, o código dos exercícios nem os testes. Para ter tudo no seu computador, veja
        “Full experience on your own computer” no <code>README.md</code>.
      </p>
      <Card>
        <h2>Como funciona</h2>
        <ol className="flex flex-col gap-4">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-10 flex-none place-items-center rounded-lg bg-raised text-primary" aria-hidden>
                <Icon size={20} />
              </span>
              <div>
                <h3>{title}</h3>
                <p className="text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Card>
      <ConnectCard />
      <PackCard store={store} />
    </>
  );
}
