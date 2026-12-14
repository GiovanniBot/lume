import { JOURNAL_KIND_LABELS, type Concept, type JournalEntry } from '@lume/core';
import { Trash2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { ModuleBadge } from '../../components/ModuleBadge';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { plural } from '../../lib/format';
import { useSubmit } from '../../lib/useSubmit';
import { groupByDay } from './journalDays';

const TITLE = 'Diário de estudo';
const SUBTITLE = 'O que o seu agente e o tutor anotaram sobre o seu estudo. O agente lê isto para ensinar; apague o que não quiser mais aqui.';
const BACK = { to: '/perfil', label: 'Perfil' };

/** "14:30" in the device's time zone. */
const formatTime = (timestamp: string) => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' }).format(new Date(timestamp));

/** `/diario`: everything kept in the study diary (what the agent reads to teach), by day, newest first; each entry can be deleted. */
export function Journal() {
  const store = useStore();
  const load = useCallback(async () => {
    const [entries, concepts] = await Promise.all([store.listJournal(), store.listConcepts()]);
    return { entries, concepts };
  }, [store]);
  const data = useLoad(load);
  const { update } = data;

  const byId = useMemo(() => new Map((data.status === 'ready' ? data.data.concepts : []).map((concept) => [concept.id, concept])), [data]);
  const remove = useCallback((id: string) => update((current) => ({ ...current, entries: current.entries.filter((entry) => entry.id !== id) })), [update]);

  if (data.status === 'loading') return <TabSkeleton />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  const { entries } = data.data;

  if (entries.length === 0) {
    return (
      <Screen title={TITLE} subtitle={SUBTITLE} area="profile" back={BACK}>
        <Card tone="highlight">
          <LumeMascot state="curioso" size={80} />
          <h2 className="text-lg leading-[1.3]">Seu diário ainda está vazio.</h2>
          <p className="text-muted-foreground">Ao fim de uma conversa com o tutor, você escolhe o que guardar aqui.</p>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={TITLE} subtitle={SUBTITLE} area="profile" back={BACK}>
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {plural(entries.length, 'anotação', 'anotações')}
      </p>
      <div className="flex flex-col gap-6">
        {groupByDay(entries, new Date()).map((day) => {
          const headingId = `diario-${day.key}`;
          return (
            <section key={day.key} className="flex flex-col gap-3" aria-labelledby={headingId}>
              <h2 id={headingId} className="text-base leading-[1.5] font-bold">
                {day.label}
              </h2>
              <ul className="flex flex-col gap-3">
                {day.entries.map((entry) => (
                  <li key={entry.id}>
                    <JournalCard entry={entry} concept={entry.conceptId === null ? undefined : byId.get(entry.conceptId)} onRemoved={remove} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Screen>
  );
}

/** One diary entry: its kind, the concept, the text (in quotes when they are the learner's words), and delete. */
function JournalCard({ entry, concept, onRemoved }: { entry: JournalEntry; concept: Concept | undefined; onRemoved: (id: string) => void }) {
  const store = useStore();
  const [confirming, setConfirming] = useState(false);
  const removing = useSubmit();

  return (
    <Card as="article" className="gap-3">
      <div className="flex min-w-0 flex-col items-start gap-2">
        <p className="text-sm font-bold text-muted-foreground">
          {JOURNAL_KIND_LABELS[entry.kind]}
          {entry.learnerWords && <span className="font-normal">, nas suas palavras</span>}
        </p>
        {concept && <ModuleBadge track={concept.track}>{concept.title}</ModuleBadge>}
      </div>

      <p className="leading-[1.6] break-words whitespace-pre-line">{entry.learnerWords ? `“${entry.text}”` : entry.text}</p>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          <time dateTime={entry.createdAt}>{formatTime(entry.createdAt)}</time>
        </p>
        {!confirming && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-11 rounded-full text-muted-foreground hover:not-disabled:bg-destructive/10 hover:text-destructive"
            aria-label="Apagar do diário"
            onClick={() => setConfirming(true)}
          >
            <Trash2 size={18} aria-hidden />
          </Button>
        )}
      </div>

      {confirming && (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3" role="group" aria-label="Apagar do diário">
          <p className="text-sm font-semibold">Apagar esta anotação do diário? O seu agente deixa de vê-la.</p>
          {removing.error && <Notice tone="error">{removing.error}</Notice>}
          <div className="flex gap-2">
            <Button
              variant="destructive"
              size="sm"
              loading={removing.busy}
              onClick={() =>
                void removing.run(async () => {
                  await store.deleteJournalEntry(entry.id);
                  onRemoved(entry.id);
                })
              }
            >
              Apagar
            </Button>
            <Button variant="secondary" size="sm" disabled={removing.busy} onClick={() => setConfirming(false)} autoFocus>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
