import { Download, KeyRound, MessageCircle, Settings2, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { SamplePackButton } from '../../components/SamplePackButton';
import { Notice } from '../../components/Status';
import type { LocalDataStore } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { datedFilename, downloadJson } from '../../lib/download';
import { plural, samplePackMessage } from '../../lib/format';
import { useSubmit } from '../../lib/useSubmit';
import styles from './Agent.module.css';

export function Agent() {
  const store = useStore();
  return (
    <Screen title="Agente" subtitle="Quem ensina é o seu Claude. O Lume guarda o que ele cria para você.">
      <Card tone="raised">
        <p>
          O Lume não tem IA própria. O seu agente conversa com você, entende como você aprende e deixa aqui perguntas
          feitas sob medida. Depois, você revisa sozinho, todo dia, mesmo sem internet.
        </p>
      </Card>
      {store.mode === 'local' ? <PackCard store={store} /> : <ConnectSteps />}
    </Screen>
  );
}

const STEPS = [
  { icon: KeyRound, title: 'Crie uma chave de acesso', text: 'É uma senha só para o agente. Você vê uma vez e pode cancelar quando quiser.' },
  { icon: Settings2, title: 'Cole a configuração no Claude', text: 'Um trecho pronto para copiar, que liga o Claude ao seu Lume.' },
  { icon: MessageCircle, title: 'Peça para ele te ensinar', text: 'Por exemplo: "me ensina closures do jeito que eu aprendo".' },
];

function ConnectSteps() {
  return (
    <Card>
      <div className={styles.titleRow}>
        <h2>Conectar o Claude</h2>
        <span className={styles.badge}>Em breve</span>
      </div>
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
    </Card>
  );
}

/** Local mode: questions arrive and leave as a pack file (JSON in the Lume format). */
function PackCard({ store }: { store: LocalDataStore }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, run } = useSubmit();

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // lets the same file be picked again
    if (!file) return;
    setMessage(null);
    void run(async () => {
      const result = await store.importPack(await readJson(file));
      setMessage(
        result.skipped > 0
          ? `${plural(result.added, 'pergunta nova', 'perguntas novas')}. ${plural(result.skipped, 'já existia', 'já existiam')}.`
          : `${plural(result.added, 'pergunta importada', 'perguntas importadas')}.`,
      );
    });
  }

  function exportPack() {
    setMessage(null);
    void run(async () => {
      const pack = await store.exportPack();
      if (pack.questions.length === 0) {
        setMessage('Ainda não há perguntas para exportar.');
        return;
      }
      downloadJson(datedFilename('lume-pacote'), pack);
    });
  }

  return (
    <Card>
      <h2>Pacote de perguntas</h2>
      <p className="muted">
        Um pacote é um arquivo <code>.json</code> no formato do Lume. O seu agente pode gerar um para você; importe aqui
        para começar a revisar.
      </p>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onFile} />
      <div className={styles.actions}>
        <Button icon={<Upload size={18} />} loading={busy} onClick={() => fileInput.current?.click()}>
          Importar pacote
        </Button>
        <Button variant="secondary" icon={<Download size={18} />} disabled={busy} onClick={exportPack}>
          Exportar pacote
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      <div className={styles.sample}>
        <p className="muted">Ainda sem pacote? Experimente com perguntas de exemplo sobre JavaScript e TypeScript.</p>
        <SamplePackButton store={store} variant="secondary" onLoaded={(added) => setMessage(samplePackMessage(added))} />
      </div>
    </Card>
  );
}

async function readJson(file: File): Promise<unknown> {
  try {
    return JSON.parse(await file.text());
  } catch {
    // Not JSON at all: null makes the import answer "this isn't a Lume pack".
    return null;
  }
}
