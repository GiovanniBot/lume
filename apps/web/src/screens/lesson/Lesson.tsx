import {
  agentLessonHandoffText,
  buildLessonTutorContext,
  TRACK_META,
  TUTOR_LESSON_SYSTEM_PROMPT,
  type Concept,
  type Lesson as LessonData,
  type Note,
} from '@lume/core';
import { ChevronLeft, MessageCircle, NotebookPen } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { KindIcon } from '../../components/KindIcon';
import { LessonBody } from '../../components/LessonBody';
import { ModuleBadge } from '../../components/ModuleBadge';
import { NotePanel, type Measurable } from '../../components/NotePanel';
import { PathBar } from '../../components/PathBar';
import { ReinforceBadge } from '../../components/ReinforceBadge';
import { LoadError, Loading } from '../../components/Status';
import { TutorPanel } from '../../components/TutorPanel';
import { UserFacingError } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { useLoad } from '../../data/useLoad';
import { KIND_TINTS } from '../../lib/identity';
import { openedFromReview, openedInPath } from '../../lib/path';
import { useIsDesktop } from '../../lib/useMediaQuery';
import { TutorChat } from '../exercise/TutorChat';
import { useTutorChat, type TutorContextBuilder } from '../exercise/useTutorChat';
import { askAboutPassage } from './askAboutPassage';
import { NoteCompose, NoteDetails } from './NoteContent';
import { DockedSelectionBar, FloatingSelectionMenu } from './SelectionMenu';
import { useTextSelection } from './useTextSelection';

/** `/licao/:id`: a base lesson ("Base do conceito"), read before the concept's exercises. */
export function Lesson() {
  const { id = '' } = useParams();
  const store = useStore();
  const load = useCallback(async () => {
    const [lesson, concepts] = await Promise.all([store.getLesson(id), store.listConcepts()]);
    return { lesson, concept: lesson ? concepts.find((concept) => concept.id === lesson.conceptId) : undefined };
  }, [store, id]);
  const data = useLoad(load);

  if (data.status === 'loading') return <Loading />;
  if (data.status === 'error') return <LoadError onRetry={data.reload} />;
  const { lesson, concept } = data.data;
  // A retired lesson was replaced by the agent: the path has the new one.
  if (!lesson || lesson.retiredAt !== null) return <NotFound />;
  return <LessonReader key={lesson.id} lesson={lesson} concept={concept} />;
}

/**
 * Where the header's back button goes: the review it was opened from, else the concept's sheet on its track ("Mapa"
 * in path mode, "Conceito" otherwise), or the map when the concept is unknown.
 */
function backLink(state: unknown, concept: Concept | undefined): { to: string; label: string } {
  if (openedFromReview(state)) return { to: '/revisao', label: 'Revisão' };
  if (!concept) return { to: '/mapa', label: 'Mapa' };
  return { to: `/mapa/${concept.track}?conceito=${encodeURIComponent(concept.id)}`, label: openedInPath(state) ? 'Mapa' : 'Conceito' };
}

const NO_NOTES: Note[] = [];

/** How long "Guardado nas suas anotações." stays. */
const SAVED_MS = 6000;

const TUTOR_GREETING = 'Oi! Estou vendo esta base e o que você já anotou nela. O que ficou confuso?';
const TUTOR_CHIPS = ['Explica de outro jeito', 'Me dá outro exemplo', 'Para que eu vou usar isso?'];

function LessonReader({ lesson, concept }: { lesson: LessonData; concept: Concept | undefined }) {
  const store = useStore();
  const location = useLocation();
  const desktop = useIsDesktop();
  const back = backLink(location.state, concept);
  const reinforcement = lesson.reason === 'reinforcement';
  const notesHref = `/anotacoes?conceito=${encodeURIComponent(lesson.conceptId)}`;

  // A new step starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Read once the learner moves on, not when the page opens.
  const markRead = useCallback(async () => {
    if (lesson.readAt === null) await store.markLessonRead(lesson.id);
  }, [store, lesson]);

  // The notes of this lesson, highlighted in the text. If they can't load, the lesson still reads fine.
  const notesLoad = useLoad(useCallback(() => store.listNotes({ lessonId: lesson.id }), [store, lesson.id]));
  const notes = notesLoad.status === 'ready' ? notesLoad.data : NO_NOTES;

  // --- the tutor -------------------------------------------------------------------------------------------------

  // One conversation per base, saved on this device. The hook lives here, so closing the panel keeps a reply
  // arriving; moving to another step (another screen, or another base: a new reader) closes it.
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorDraft, setTutorDraft] = useState('');
  const [tutorFocus, setTutorFocus] = useState(0);
  // The concept's exercises, so the tutor knows what not to solve: read the first time the tutor opens.
  const [exercises, setExercises] = useState<{ title: string; prompt: string }[]>([]);
  const exercisesAsked = useRef(false);
  useEffect(() => {
    if (!tutorOpen || exercisesAsked.current) return;
    exercisesAsked.current = true;
    store.listExercises().then(
      (list) =>
        setExercises(
          list
            .filter((exercise) => exercise.conceptId === lesson.conceptId && exercise.retiredAt === null)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
            .map(({ title, prompt }) => ({ title, prompt })),
        ),
      // The tutor still helps without them.
      () => undefined,
    );
  }, [tutorOpen, store, lesson.conceptId]);
  const newestNotes = useMemo(() => [...notes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [notes]);
  const buildTutorContext = useCallback<TutorContextBuilder>(
    (profile, journal) =>
      buildLessonTutorContext({
        lesson,
        conceptTitle: concept?.title ?? '',
        trackTitle: concept ? TRACK_META[concept.track].title : '',
        exercises,
        notes: newestNotes,
        profile,
        journal,
      }),
    [lesson, concept, exercises, newestNotes],
  );
  const tutor = useTutorChat(`lesson:${lesson.id}`, buildTutorContext, TUTOR_LESSON_SYSTEM_PROMPT, {
    tag: 'estado_da_base',
    conceptId: lesson.conceptId,
  });
  const tutorHandoff = useCallback(() => agentLessonHandoffText(buildTutorContext(tutor.profile)), [buildTutorContext, tutor.profile]);
  /** Opens the tutor; `draft` (from a selected passage) goes in the composer, not sent. */
  const openTutor = useCallback((draft?: string) => {
    if (draft !== undefined) setTutorDraft(draft);
    setTutorOpen(true);
    setTutorFocus((value) => value + 1);
  }, []);
  const closeTutor = useCallback(() => setTutorOpen(false), []);

  // --- selecting and saving a passage -------------------------------------------------------------------------

  const body = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [composing, setComposing] = useState<{ quote: string } | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const selection = useTextSelection(body, composing !== null || opened !== null || tutorOpen);
  const { pending, clear } = selection;
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: 'saved' | 'error'; text: string; key: number } | null>(null);
  // The popover points at the selection (saving with a comment) or at the passage opened.
  const panelAnchor = useRef<Measurable | null>(null);

  useEffect(() => {
    if (status?.kind !== 'saved') return;
    const timer = window.setTimeout(() => setStatus(null), SAVED_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  const save = useCallback(
    async (comment: string | null, anchor = pending?.anchor) => {
      if (!anchor) return;
      const note = await store.addNote({
        conceptId: lesson.conceptId,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        quote: anchor.quote,
        comment,
        block: anchor.block,
        startOffset: anchor.startOffset,
        endOffset: anchor.endOffset,
      });
      notesLoad.update((list) => [note, ...list]);
      clear();
      setStatus({ kind: 'saved', text: 'Guardado nas suas anotações.', key: Date.now() });
    },
    [store, lesson, pending, notesLoad, clear],
  );

  const saveNow = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      await save(null);
    } catch (cause) {
      setStatus({ kind: 'error', text: cause instanceof UserFacingError ? cause.message : 'Não deu para guardar agora. Tente de novo.', key: Date.now() });
    } finally {
      setSaving(false);
    }
  }, [save, saving]);

  const startComment = useCallback(() => {
    if (!pending) return;
    const range = pending.range;
    panelAnchor.current = { getBoundingClientRect: () => range.getBoundingClientRect() };
    setComposing({ quote: pending.anchor.quote });
  }, [pending]);

  // "Perguntar ao tutor": the passage goes in the tutor's composer, ready to be continued or sent.
  const askTutor = useCallback(() => {
    if (!pending) return;
    const draft = askAboutPassage(pending.anchor.quote);
    clear();
    openTutor(draft);
  }, [pending, clear, openTutor]);

  // Alt+A takes the keyboard to the menu; Escape lets the selection go. Neither while the tutor is open (Escape
  // closes only the panel there).
  useEffect(() => {
    if (!pending || composing || tutorOpen) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
      } else if (event.key === 'Escape') {
        clear();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pending, composing, tutorOpen, clear]);

  // --- a highlighted passage, opened ----------------------------------------------------------------------------

  const openNote = useCallback((element: Element) => {
    const id = element.getAttribute('data-note');
    if (!id) return;
    panelAnchor.current = element;
    setOpened(id);
  }, []);

  function onBodyClick(event: MouseEvent<HTMLDivElement>) {
    const mark = (event.target as Element).closest('mark[data-note]');
    // Selecting over a highlight is a new selection, not a click on it.
    if (!mark || !document.getSelection()?.isCollapsed) return;
    openNote(mark);
  }

  function onBodyKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const mark = (event.target as Element).closest('mark[data-note][tabindex]');
    if (!mark) return;
    event.preventDefault();
    openNote(mark);
  }

  const openedNote = notes.find((note) => note.id === opened) ?? null;
  const focusOpened = useCallback(() => {
    const id = panelAnchor.current instanceof Element ? panelAnchor.current.getAttribute('data-note') : null;
    if (id) body.current?.querySelector<HTMLElement>(`mark[data-note="${CSS.escape(id)}"][tabindex]`)?.focus({ preventScroll: true });
  }, []);

  const menuProps = { onHold: selection.holdPointer, onSave: () => void saveNow(), onComment: startComment, onAsk: askTutor, busy: saving };
  const showMenu = pending !== null && composing === null && !tutorOpen;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-5 flex flex-none items-center gap-2 border-b border-border bg-background px-2 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] lg:px-6">
        <Button asChild variant="ghost">
          <Link to={back.to} className="no-underline">
            <ChevronLeft size={20} aria-hidden />
            {back.label}
          </Link>
        </Button>
        <span className={cn('flex min-w-0 flex-1 items-center gap-2 text-sm font-bold', KIND_TINTS.lesson.ink)}>
          <KindIcon kind="lesson" size={16} variant="bare" />
          <span className="truncate">Base do conceito</span>
        </span>
        <TutorButton open={tutorOpen} onOpen={() => openTutor()} />
        <NotesButton href={notesHref} count={notes.length} />
      </header>

      <main className="flex-1 px-4 pt-6 pb-12 lg:pt-10 lg:pb-16">
        <article className="mx-auto flex w-full max-w-[680px] flex-col gap-4" aria-labelledby="lesson-title">
          <div className="flex flex-wrap gap-2">
            {concept && <ModuleBadge track={concept.track}>{`${TRACK_META[concept.track].title} · ${concept.title}`}</ModuleBadge>}
            {reinforcement && <ReinforceBadge />}
            {lesson.readAt !== null && <Badge variant="success">Lida</Badge>}
          </div>
          <h1 id="lesson-title" className="text-[1.5rem] leading-[1.25] lg:text-[1.75rem]">
            {lesson.title}
          </h1>
          {reinforcement && <p className="text-muted-foreground">Seu agente escreveu esta base depois de ver onde você errou.</p>}
          <div ref={body} onClick={onBodyClick} onKeyDown={onBodyKey}>
            <LessonBody body={lesson.body} className="mt-2" highlights={notes} />
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4 self-start"
            icon={<MessageCircle size={16} aria-hidden />}
            aria-haspopup="dialog"
            onClick={() => openTutor()}
          >
            Conversar com o tutor
          </Button>
        </article>
      </main>

      {desktop && showMenu && <FloatingSelectionMenu ref={menu} range={pending.range} {...menuProps} />}

      <div className="sticky bottom-0 z-5">
        <SaveStatus status={status} href={notesHref} />
        <AnimatePresence>{!desktop && showMenu && <DockedSelectionBar ref={menu} {...menuProps} />}</AnimatePresence>
        {/* While the tutor is open, Ctrl+Enter is the composer's, not "Continuar". */}
        <PathBar current={`lesson:${lesson.id}`} canContinue onContinue={markRead} shortcut={!tutorOpen} innerClassName="max-w-[680px]" />
      </div>

      <TutorPanel open={tutorOpen} onClose={closeTutor} desktop={desktop} description="Conversa com o tutor sobre esta base">
        <TutorChat
          chat={tutor}
          greeting={TUTOR_GREETING}
          chips={TUTOR_CHIPS}
          subtitle="Vê a base e as suas anotações"
          agentSees="O pedido já leva a base, os enunciados dos exercícios e os trechos que você guardou."
          onClose={closeTutor}
          handoffText={tutorHandoff}
          draft={tutorDraft}
          onDraftChange={setTutorDraft}
          focusKey={tutorFocus}
          className="min-h-0 flex-1"
        />
      </TutorPanel>

      <NotePanel
        open={composing !== null}
        title="Salvar e comentar"
        anchor={panelAnchor}
        onClose={() => {
          setComposing(null);
          clear();
        }}
      >
        {composing && (
          <NoteCompose
            quote={composing.quote}
            onCancel={() => {
              setComposing(null);
              clear();
            }}
            onSave={async (comment) => {
              await save(comment);
              setComposing(null);
            }}
          />
        )}
      </NotePanel>

      <NotePanel open={openedNote !== null} title="Anotação" anchor={panelAnchor} onClose={() => setOpened(null)} onClosed={focusOpened}>
        {openedNote && (
          <NoteDetails
            key={openedNote.id}
            note={openedNote}
            allHref={notesHref}
            onSaveComment={async (comment) => {
              const updated = await store.updateNoteComment(openedNote.id, comment);
              notesLoad.update((list) => list.map((note) => (note.id === updated.id ? updated : note)));
            }}
            onRemove={async () => {
              await store.deleteNote(openedNote.id);
              setOpened(null);
              notesLoad.update((list) => list.filter((note) => note.id !== openedNote.id));
            }}
          />
        )}
      </NotePanel>
    </div>
  );
}

/** "Minhas anotações" in the header: the notebook icon with this lesson's count, to the notes of the concept. */
function NotesButton({ href, count }: { href: string; count: number }) {
  const label = count > 0 ? `Minhas anotações (${count} nesta base)` : 'Minhas anotações';
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild variant="ghost" size="icon-sm" className="relative size-11 rounded-full text-muted-foreground hover:text-foreground">
          <Link to={href} aria-label={label} className="no-underline">
            <NotebookPen size={20} aria-hidden />
            {count > 0 && (
              <span className="absolute top-1 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] leading-none font-extrabold text-primary-foreground tabular-nums" aria-hidden>
                {count > 99 ? '99+' : count}
              </span>
            )}
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>Minhas anotações</TooltipContent>
    </Tooltip>
  );
}

/** The tutor in the header: an icon button beside "Minhas anotações". */
function TutorButton({ open, onOpen }: { open: boolean; onOpen: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="size-11 rounded-full text-muted-foreground hover:text-foreground"
          aria-label="Conversar com o tutor"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={onOpen}
        >
          <MessageCircle size={20} aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Conversar com o tutor</TooltipContent>
    </Tooltip>
  );
}

/** "Guardado nas suas anotações." with "Ver", or why saving failed; a polite live region kept in the page. */
function SaveStatus({ status, href }: { status: { kind: 'saved' | 'error'; text: string; key: number } | null; href: string }) {
  return (
    <div aria-live="polite" className={cn('pointer-events-none flex justify-center px-4', status && 'pb-2')}>
      {status && (
        <p
          key={status.key}
          role={status.kind === 'error' ? 'alert' : undefined}
          className="pointer-events-auto flex min-h-10 animate-in items-center gap-3 rounded-full border border-border bg-popover px-4 py-1.5 text-sm font-semibold shadow-float duration-200 fade-in-0 slide-in-from-bottom-1"
        >
          <span className={status.kind === 'error' ? 'text-destructive' : undefined}>{status.text}</span>
          {status.kind === 'saved' && (
            <Link to={href} className="font-bold">
              Ver
            </Link>
          )}
        </p>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-content flex-col justify-center gap-4 px-4 py-8 md:max-w-[640px]">
      <Card>
        <h1 className="text-lg leading-[1.3]">Base não encontrada</h1>
        <p className="text-muted-foreground">Seu agente pode ter trocado esta base por outra. As bases que você tem estão na sua trilha.</p>
        <Button asChild className="w-full">
          <Link to="/mapa" className="no-underline">
            Ver a trilha
          </Link>
        </Button>
      </Card>
    </div>
  );
}
