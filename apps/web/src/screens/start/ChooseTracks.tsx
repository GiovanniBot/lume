import type { Track } from '@lume/core';
import { motion } from 'motion/react';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { Loading, LoadError, Notice } from '../../components/Status';
import { TrackPicker } from '../../components/TrackPicker';
import { TrackPresets } from '../../components/TrackPresets';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { useSubmit } from '../../lib/useSubmit';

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

  return (
    <motion.div
      className="mx-auto flex min-h-dvh w-full max-w-content flex-col gap-6 px-4 pt-8 md:max-w-[640px] lg:max-w-[880px] lg:pt-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="relative flex flex-col items-center gap-2">
        {/* The mascot on its warm halo, as on the entry screens, curious about what comes next. */}
        <span className="absolute -top-3 size-28 rounded-full bg-halo blur-[6px]" aria-hidden />
        <LumeMascot state="curioso" size={80} className="relative" />
      </div>
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-[1.5rem]">O que você quer estudar?</h1>
        <p className="mx-auto max-w-[560px] text-muted-foreground">
          Escolha uma ou mais trilhas. Elas aparecem primeiro no mapa e guiam o seu agente. Dá para mudar quando quiser.
        </p>
      </div>

      <TrackPresets value={value} onChange={setValue} />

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
