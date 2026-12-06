import { TRACKS, type Track } from '@lume/core';
import { Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Logo } from '../../components/Logo';
import { Loading, LoadError, Notice } from '../../components/Status';
import { TrackPicker } from '../../components/TrackPicker';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { useSubmit } from '../../lib/useSubmit';

/** A gentle first path for someone starting from zero. */
const SUGGESTION: readonly Track[] = ['web', 'css', 'js'];

/** `/comecar`: "O que você quer estudar?", asked once (Hoje sends the learner here until they answer or skip). */
export function ChooseTracks() {
  const store = useStore();
  const profile = useLoad(useCallback(() => store.getProfile(), [store]));
  if (profile.status === 'loading') return <Loading />;
  if (profile.status === 'error') return <LoadError onRetry={profile.reload} />;
  return <ChooseTracksForm initial={profile.data.studyTracks ?? []} />;
}

function ChooseTracksForm({ initial }: { initial: Track[] }) {
  const store = useStore();
  const navigate = useNavigate();
  const [value, setValue] = useState<Track[]>(initial);
  // Which button is saving, so only that one shows the spinner.
  const [saving, setSaving] = useState<'continue' | 'skip' | null>(null);
  const { busy, error, run } = useSubmit();

  function save(studyTracks: Track[], which: 'continue' | 'skip') {
    setSaving(which);
    void run(async () => {
      await store.updateProfile({ studyTracks });
      navigate('/hoje', { replace: true });
    });
  }

  function applySuggestion() {
    const next = new Set([...value, ...SUGGESTION]);
    setValue(TRACKS.filter((track) => next.has(track)));
  }

  return (
    <motion.div
      className="mx-auto flex min-h-dvh w-full max-w-content flex-col gap-6 px-4 pt-8 md:max-w-[640px] lg:max-w-[880px] lg:pt-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="relative flex flex-col items-center gap-2">
        {/* The "small warm light", as on the entry screens. */}
        <span
          className="absolute -top-6 size-32 animate-breathe rounded-full bg-[radial-gradient(circle,rgb(255_179_71/0.28),transparent_65%)] blur-[6px]"
          aria-hidden
        />
        <Logo size={48} className="relative" />
      </div>
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-[1.5rem]">O que você quer estudar?</h1>
        <p className="mx-auto max-w-[560px] text-muted-foreground">
          Escolha uma ou mais trilhas. Elas aparecem primeiro no mapa e guiam o seu agente. Dá para mudar quando quiser.
        </p>
      </div>

      <Card tone="raised" className="md:flex-row md:items-center">
        <div className="flex flex-1 items-start gap-3">
          <span className="grid size-10 flex-none place-items-center rounded-full bg-accent text-primary" aria-hidden>
            <Sparkles size={20} />
          </span>
          <p className="self-center">Começando do zero? Fundamentos da web, CSS e JavaScript são um bom primeiro caminho.</p>
        </div>
        <Button variant="secondary" size="sm" className="self-start md:self-auto" onClick={applySuggestion}>
          Usar sugestão
        </Button>
      </Card>

      <TrackPicker value={value} onChange={setValue} />

      {/* Phones and tablets: within thumb reach at the bottom, like the review. Desktop: inline. */}
      {error && <Notice tone="error">{error}</Notice>}
      <footer className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-linear-to-t from-background from-70% to-transparent pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mt-0 lg:flex-row-reverse lg:items-center lg:justify-start lg:gap-3 lg:bg-none lg:pt-0 lg:pb-12">
        <Button
          className="w-full lg:w-auto lg:min-w-48"
          disabled={value.length === 0 || busy}
          loading={busy && saving === 'continue'}
          onClick={() => save(value, 'continue')}
        >
          Continuar
        </Button>
        <Button variant="ghost" className="w-full lg:w-auto" disabled={busy} loading={busy && saving === 'skip'} onClick={() => save([], 'skip')}>
          Pular por agora
        </Button>
      </footer>
    </motion.div>
  );
}
