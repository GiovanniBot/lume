import type { Track } from '@lume/core';
import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { LoadError, Notice } from '../../components/Status';
import { TrackPicker } from '../../components/TrackPicker';
import { TrailCard } from '../../components/TrailCards';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { readAgentStep } from '../../lib/agentSetup';
import { EASE_LUME } from '../../lib/motion';
import { inMapOrder, sameTracks, TRAILS } from '../../lib/trails';
import { useSubmit } from '../../lib/useSubmit';

/**
 * `/comecar`: "O que você quer estudar?" (a ready-made trail or the modules one by one), asked once (Hoje sends the
 * learner here until they answer or skip). Nothing moves after the first paint: the heading and the choices show at
 * once (inert until the profile arrives), the pills and buttons keep their room, and an error has its own line.
 */
export function ChooseTracks() {
  const store = useStore();
  const profile = useLoad(useCallback(() => store.getProfile(), [store]));
  if (profile.status === 'error') return <LoadError onRetry={profile.reload} />;
  const ready = profile.status === 'ready';
  return (
    <motion.div
      className="mx-auto flex min-h-dvh w-full max-w-content flex-col gap-6 px-4 pt-8 md:max-w-[640px] lg:max-w-[880px] lg:pt-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: EASE_LUME }}
    >
      {/* The mascot on its warm halo, as on the entry screens, curious about what comes next, in a fixed box. */}
      <div className="relative flex h-20 flex-none flex-col items-center">
        <span className="absolute -top-3 size-28 rounded-full bg-halo blur-[6px]" aria-hidden />
        <LumeMascot state="curioso" size={80} className="relative" />
      </div>
      <div className="flex flex-col gap-2 text-center">
        <h1 className="min-h-[1.2em] text-[1.5rem]">O que você quer estudar?</h1>
        <p className="mx-auto max-w-[560px] text-muted-foreground">
          Escolha uma trilha pronta ou monte a sua com os módulos que quiser. Ela guia o seu agente. Dá para trocar quando quiser.
        </p>
      </div>
      <ChooseTracksForm key={ready ? 'ready' : 'loading'} initial={ready ? (profile.data.studyTracks ?? []) : []} pending={!ready} />
    </motion.div>
  );
}

function ChooseTracksForm({ initial, pending }: { initial: Track[]; pending: boolean }) {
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
      // The second first-run step, once per device: connecting the agent.
      navigate(readAgentStep() === 'unseen' ? '/comecar/agente' : '/hoje', { replace: true });
    });
  }

  return (
    // `contents`: the sections stay items of the page column; `inert` while the saved choice is still loading.
    <div className="contents" inert={pending} aria-busy={pending || undefined}>
      <section className="flex flex-col gap-3" aria-labelledby="comecar-prontas">
        <h2 id="comecar-prontas" className="text-lg leading-[1.3]">
          Trilhas prontas
        </h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {TRAILS.map((trail) => {
            const on = sameTracks(trail.tracks, value);
            return (
              <li key={trail.id} className="flex flex-col">
                <TrailCard
                  trail={trail}
                  lit={on}
                  pill={
                    <Badge>
                      <Check size={14} strokeWidth={3} aria-hidden />
                      Selecionada
                    </Badge>
                  }
                >
                  {/* Hidden, not removed, once chosen: the card keeps its height. */}
                  <Button variant="secondary" size="sm" className={cn('self-start', on && 'invisible')} onClick={() => setValue(inMapOrder(trail.tracks))}>
                    Usar esta trilha
                  </Button>
                </TrailCard>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="comecar-personalizar">
        <div className="flex flex-col gap-1">
          <h2 id="comecar-personalizar" className="text-lg leading-[1.3]">
            Personalizar
          </h2>
          <p className="text-muted-foreground">Ou escolha os módulos um por um.</p>
        </div>
        <TrackPicker value={value} onChange={setValue} />
      </section>

      {/* Phones and tablets: within thumb reach at the bottom, like the review. Desktop: inline. */}
      <footer className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-linear-to-t from-background from-70% to-transparent pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mt-0 lg:bg-none lg:pt-0 lg:pb-12">
        {/* The error's line is always there, so it never pushes the buttons. */}
        <div className="min-h-5">{error && <Notice tone="error">{error}</Notice>}</div>
        <div className="flex flex-col gap-2 lg:flex-row-reverse lg:items-center lg:justify-start lg:gap-3">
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
        </div>
      </footer>
    </div>
  );
}
