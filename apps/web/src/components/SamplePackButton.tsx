import { Button } from '@/components/ui/button';
import type { ImportResult, LocalDataStore } from '../data/DataStore';
import { useSubmit } from '../lib/useSubmit';
import { Notice } from './Status';

interface SamplePackButtonProps {
  store: LocalDataStore;
  /** Called after the questions are saved, so the screen can reload. */
  onLoaded: (result: ImportResult) => void;
  variant?: 'default' | 'secondary';
}

/** Local mode only: loads the bundled sample questions and exercises, so the app can be tried without an agent. */
export function SamplePackButton({ store, onLoaded, variant = 'default' }: SamplePackButtonProps) {
  const { busy, error, run } = useSubmit();

  function load() {
    void run(async () => {
      // Loaded on demand: the pack is not part of the first download.
      const { default: pack } = await import('../data/sample-pack.json');
      const result = await store.importPack(pack);
      onLoaded(result);
    });
  }

  return (
    <>
      <Button className="w-full" variant={variant} loading={busy} onClick={load}>
        Carregar perguntas de exemplo
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
