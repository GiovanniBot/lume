import { FileJson, MessageCircle, Upload } from 'lucide-react';
import { Card } from '../../../components/Card';
import type { LocalDataStore } from '../../../data/DataStore';
import styles from '../Agent.module.css';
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

/** Local mode: the agent writes a pack file on the computer; the learner imports it here. */
export function LocalAgent({ store }: { store: LocalDataStore }) {
  return (
    <>
      <Card>
        <h2>Como funciona sem conta</h2>
        <ol className={styles.steps}>
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className={styles.stepIcon} aria-hidden>
                <Icon size={20} />
              </span>
              <div>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className={styles.small}>
          No modo local o Claude não vê seus acertos e erros, porque eles ficam só neste aparelho. Com uma conta, ele
          acompanha tudo e as perguntas chegam sozinhas.
        </p>
      </Card>
      <ConnectCard />
      <PackCard store={store} />
    </>
  );
}
