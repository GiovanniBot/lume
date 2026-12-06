import { Download, Upload } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { SamplePackButton } from '../../../components/SamplePackButton';
import { Notice } from '../../../components/Status';
import type { LocalDataStore } from '../../../data/DataStore';
import { datedFilename, downloadJson } from '../../../lib/download';
import { plural, samplePackMessage } from '../../../lib/format';
import { scrollBehavior } from '../../../lib/motion';
import { useSubmit } from '../../../lib/useSubmit';

/** Local mode: questions arrive and leave as a pack file (JSON in the Lume format). */
export function PackCard({ store }: { store: LocalDataStore }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const { busy, error, run } = useSubmit();

  // Links that say "Importar um pacote" land here (`/agente#pacote`): bring the card into view once the page is in.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== '#pacote') return;
    const timer = window.setTimeout(
      () => document.getElementById('pacote')?.scrollIntoView({ block: 'start', behavior: scrollBehavior() }),
      250,
    );
    return () => window.clearTimeout(timer);
  }, [hash]);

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
    <Card id="pacote" className="scroll-mt-6 lg:col-span-2">
      <h2>Pacote de perguntas</h2>
      <p className="text-muted-foreground">
        Um pacote é um arquivo <code>.json</code> no formato do Lume, como o que o seu agente grava. Importe para revisar
        as perguntas; exporte para guardar uma cópia ou levar para outro aparelho.
      </p>
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={onFile} />
      <div className="grid gap-3 lg:grid-cols-2">
        <Button icon={<Upload size={18} />} loading={busy} onClick={() => fileInput.current?.click()}>
          Importar pacote
        </Button>
        <Button variant="secondary" icon={<Download size={18} />} disabled={busy} onClick={exportPack}>
          Exportar pacote
        </Button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}
      <div className="mt-2 flex flex-col gap-3 border-t border-border pt-4 [&_p]:text-sm">
        <p className="text-muted-foreground">Ainda sem pacote? Experimente com perguntas de exemplo sobre JavaScript e TypeScript.</p>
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
