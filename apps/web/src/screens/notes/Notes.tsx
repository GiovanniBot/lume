import { TEXT_LIMITS, TRACK_META, charLength, type Concept, type Note } from '@lume/core';
import { MessageSquarePlus, Pencil, Search, Trash2, X } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { ModuleIcon } from '../../components/ModuleIcon';
import { NoteCommentField } from '../../components/NoteCommentField';
import { NoteQuote } from '../../components/NotePanel';
import { Screen } from '../../components/Screen';
import { LoadError, Notice, TabSkeleton } from '../../components/Status';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { formatDate, plural } from '../../lib/format';
import { MODULE_TINTS } from '../../lib/identity';
import { useSubmit } from '../../lib/useSubmit';

const TITLE = 'Anotações';
const SUBTITLE = 'Os trechos que você guardou das bases, com os seus comentários.';

/** Lower case without accents, so "funcao" finds "função". */
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

interface NoteGroup {
  conceptId: string;
  notes: Note[];
}

/** By concept, the concept with the newest note first; notes newest first (as listed). */
function groupByConcept(notes: readonly Note[]): NoteGroup[] {
  const groups = new Map<string, Note[]>();
  for (const note of notes) {
    const list = groups.get(note.conceptId);
    if (list) list.push(note);
    else groups.set(note.conceptId, [note]);
  }
  return [...groups].map(([conceptId, list]) => ({ conceptId, notes: list }));
}

/** `/anotacoes`: every passage kept from the bases, by concept, to review; `?conceito=<id>` shows one concept. */
export function Notes() {
  const store = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const conceptFilter = searchParams.get('conceito');
  const [query, setQuery] = useState('');
  const load = useCallback(async () => {
    const [notes, concepts, lessons] = await Promise.all([store.listNotes(), store.listConcepts(), store.listLessons()]);
    return { notes, concepts, activeLessons: new Set(lessons.map((lesson) => lesson.id)) };
  }, [store]);
  const data = useLoad(load);
  const { update } = data;

  const byId = useMemo(() => new Map((data.status === 'ready' ? data.data.concepts : []).map((concept) => [concept.id, concept])), [data]);
  const visible = useMemo(() => {
    if (data.status !== 'ready') return [];
    const words = fold(query.trim());
    return data.data.notes.filter(
      (note) => (conceptFilter === null || note.conceptId === conceptFilter) && (!words || fold(`${note.quote}\n${note.comment ?? ''}`).includes(words)),
    );
  }, [data, query, conceptFilter]);

  const replace = useCallback((changed: Note) => update((current) => ({ ...current, notes: current.notes.map((note) => (note.id === changed.id ? changed : note)) })), [update]);
  const remove = useCallback((id: string) => update((current) => ({ ...current, notes: current.notes.filter((note) => note.id !== id) })), [update]);

  if (data.status === 'loading') return <TabSkeleton />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  const { notes, activeLessons } = data.data;

  if (notes.length === 0) {
    return (
      <Screen title={TITLE} subtitle={SUBTITLE} area="notes">
        <Card tone="highlight">
          <LumeMascot state="curioso" size={80} />
          <h2 className="text-lg leading-[1.3]">Nenhuma anotação ainda</h2>
          <p className="text-muted-foreground">Selecione um trecho de uma base e toque em “Salvar nas minhas anotações”. Ele aparece aqui.</p>
          <Button asChild variant="secondary" className="w-full sm:w-auto sm:self-start">
            <Link to="/mapa" className="no-underline">
              Ver a trilha
            </Link>
          </Button>
        </Card>
      </Screen>
    );
  }

  const filtered = conceptFilter !== null ? byId.get(conceptFilter) : undefined;
  const clearFilter = () =>
    setSearchParams(
      (params) => {
        params.delete('conceito');
        return params;
      },
      { replace: true },
    );

  return (
    <Screen title={TITLE} subtitle={SUBTITLE} area="notes">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar nos trechos e comentários" aria-label="Buscar nas anotações" className="pl-10" />
        </div>
        {conceptFilter !== null && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex min-h-11 items-center gap-1 rounded-full border border-primary bg-accent py-1 pr-1 pl-4 text-sm font-bold text-primary">
              Só: {filtered?.title ?? 'este conceito'}
              <Button variant="ghost" size="icon-sm" className="size-9 rounded-full" aria-label="Mostrar todas as anotações" onClick={clearFilter}>
                <X size={16} aria-hidden />
              </Button>
            </span>
          </div>
        )}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {visible.length === 0 ? 'Nenhuma anotação encontrada.' : plural(visible.length, 'anotação', 'anotações')}
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {groupByConcept(visible).map((group) => (
          <NoteGroupSection key={group.conceptId} group={group} concept={byId.get(group.conceptId)} activeLessons={activeLessons} onChanged={replace} onRemoved={remove} />
        ))}
      </div>
    </Screen>
  );
}

function NoteGroupSection({
  group,
  concept,
  activeLessons,
  onChanged,
  onRemoved,
}: {
  group: NoteGroup;
  concept: Concept | undefined;
  activeLessons: ReadonlySet<string>;
  onChanged: (note: Note) => void;
  onRemoved: (id: string) => void;
}) {
  const headingId = `anotacoes-${group.conceptId}`;
  return (
    <section className="flex flex-col gap-3" aria-labelledby={headingId}>
      <h2 id={headingId} className="flex flex-wrap items-baseline gap-x-3 text-base leading-[1.5] font-bold">
        <span>{concept?.title ?? 'Conceito'}</span>
        {concept && (
          <span className={cn('inline-flex items-center gap-1.5 self-center text-sm font-semibold', MODULE_TINTS[concept.track].ink)}>
            <ModuleIcon track={concept.track} size={14} variant="bare" />
            {TRACK_META[concept.track].title}
          </span>
        )}
      </h2>
      <ul className="flex flex-col gap-3">
        {group.notes.map((note) => (
          <li key={note.id}>
            <NoteCard note={note} lessonActive={note.lessonId !== null && activeLessons.has(note.lessonId)} onChanged={onChanged} onRemoved={onRemoved} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const fits = (comment: string) => charLength(comment.trim()) <= TEXT_LIMITS.noteComment;

/** One kept passage: the quote, the comment (or "Adicionar comentário"), where it came from, edit and remove. */
function NoteCard({ note, lessonActive, onChanged, onRemoved }: { note: Note; lessonActive: boolean; onChanged: (note: Note) => void; onRemoved: (id: string) => void }) {
  const store = useStore();
  const [mode, setMode] = useState<'view' | 'edit' | 'remove'>('view');
  const [draft, setDraft] = useState(note.comment ?? '');
  const saving = useSubmit();
  const removing = useSubmit();

  const edit = () => {
    setDraft(note.comment ?? '');
    setMode('edit');
  };

  return (
    <Card as="article" className="gap-3">
      <NoteQuote text={note.quote} />
      {mode === 'edit' ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!fits(draft)) return;
            void saving.run(async () => {
              onChanged(await store.updateNoteComment(note.id, draft.trim() ? draft : null));
              setMode('view');
            });
          }}
        >
          <NoteCommentField value={draft} onChange={setDraft} disabled={saving.busy} />
          {saving.error && <Notice tone="error">{saving.error}</Notice>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" loading={saving.busy} disabled={!fits(draft)}>
              Salvar
            </Button>
            <Button variant="secondary" size="sm" disabled={saving.busy} onClick={() => setMode('view')}>
              Cancelar
            </Button>
          </div>
        </form>
      ) : note.comment ? (
        <p className="leading-[1.6] whitespace-pre-line">{note.comment}</p>
      ) : (
        <Button variant="ghost" size="sm" className="-ml-3 self-start" icon={<MessageSquarePlus size={18} aria-hidden />} onClick={edit}>
          Adicionar comentário
        </Button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="min-w-0 text-sm text-muted-foreground">
          {lessonActive && note.lessonId ? (
            <>
              Base:{' '}
              <Link to={`/licao/${note.lessonId}`} className="font-semibold">
                {note.lessonTitle || 'abrir'}
              </Link>
            </>
          ) : (
            <>Base: {note.lessonTitle ? `${note.lessonTitle} (base antiga)` : 'base antiga'}</>
          )}
          {' · '}
          <time dateTime={note.createdAt}>{formatDate(note.createdAt)}</time>
        </p>
        {mode === 'view' && (
          <div className="flex gap-1">
            {note.comment && (
              <Button variant="ghost" size="icon-sm" className="size-11 rounded-full text-muted-foreground hover:text-foreground" aria-label="Editar comentário" onClick={edit}>
                <Pencil size={18} aria-hidden />
              </Button>
            )}
            <Button variant="ghost" size="icon-sm" className="size-11 rounded-full text-muted-foreground hover:not-disabled:bg-destructive/10 hover:text-destructive" aria-label="Remover anotação" onClick={() => setMode('remove')}>
              <Trash2 size={18} aria-hidden />
            </Button>
          </div>
        )}
      </div>

      {mode === 'remove' && (
        <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 p-3" role="group" aria-label="Remover anotação">
          <p className="text-sm font-semibold">Remover esta anotação? O trecho deixa de ficar marcado na base.</p>
          {removing.error && <Notice tone="error">{removing.error}</Notice>}
          <div className="flex gap-2">
            <Button
              variant="destructive"
              size="sm"
              loading={removing.busy}
              onClick={() =>
                void removing.run(async () => {
                  await store.deleteNote(note.id);
                  onRemoved(note.id);
                })
              }
            >
              Remover
            </Button>
            <Button variant="secondary" size="sm" disabled={removing.busy} onClick={() => setMode('view')} autoFocus>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

