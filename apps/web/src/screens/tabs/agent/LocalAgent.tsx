import { FileJson, MessageCircle, Upload } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Disclosure } from '../../../components/Disclosure';
import type { LocalDataStore } from '../../../data/DataStore';
import { ConnectCard } from './ConnectCard';
import { PackCard } from './PackCard';

const STEPS = [
  { icon: FileJson, title: 'Configure o Claude', text: 'Com a configuração abaixo. Sem conta, não precisa de chave.' },
  {
    icon: MessageCircle,
    title: 'Estude com ele',
    text: 'Peça, por exemplo: "me ensina closures do jeito que eu aprendo". As perguntas vão para o arquivo perguntas.lume-pack.json, na pasta lume da sua pasta pessoal.',
  },
  { icon: Upload, title: 'Importe aqui', text: 'Em "Importar pacote", escolha esse arquivo. Importar de novo só acrescenta o que é novo.' },
];

/**
 * Local mode: connecting by address needs an account, so the advanced flow comes open — the agent writes
 * a pack file on the computer and the learner imports it here.
 */
export function LocalAgent({ store }: { store: LocalDataStore }) {
  return (
    <>
      <p className="text-muted-foreground lg:col-span-2">
        Para conectar o ChatGPT ou o Claude pelo endereço do Lume, você precisa de uma conta. Sem conta, use o modo
        avançado abaixo.
      </p>
      <Disclosure className="lg:col-span-2" title="Modo avançado / sem conta" defaultOpen>
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-6">
          <Card>
            <h2>Como funciona sem conta</h2>
            <ol className="mt-2 flex flex-col gap-4">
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
            <p className="text-sm text-muted-foreground">
              No modo local o Claude não vê seus acertos e erros, porque eles ficam só neste aparelho. Com uma conta,
              ele acompanha tudo e as perguntas chegam sozinhas.
            </p>
          </Card>
          <ConnectCard />
          <PackCard store={store} />
        </div>
      </Disclosure>
    </>
  );
}
