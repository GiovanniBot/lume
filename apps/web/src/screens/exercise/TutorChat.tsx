import { JOURNAL_KIND_LABELS, TUTOR_MESSAGE_MAX, TUTOR_SUMMARY_LIMITS, type SummaryNote } from '@lume/core';
import { ArrowDown, ArrowUp, KeyRound, MoreHorizontal, NotebookPen, RotateCcw, Settings2, Square, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'motion/react';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { CopyButton } from '../../components/CopyButton';
import { Notice } from '../../components/Status';
import { LumeMascot } from '../../components/mascot/LumeMascot';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { PROVIDERS } from '../../tutor/providers';
import { ExercisePrompt } from './ExercisePrompt';
import type { TutorChat as TutorChatState, TutorSummary } from './useTutorChat';

/** How close to the end (px) still counts as "at the bottom" for following new messages. */
const NEAR_BOTTOM = 64;

/** A soft spring for things that arrive (bubbles, the "↓" button); leaving is quicker and plain. */
const POP = { type: 'spring', duration: 0.35, bounce: 0.2 } as const;
const EXIT = { duration: 0.12, ease: [0.2, 0.8, 0.2, 1] } as const;

interface TutorChatProps {
  chat: TutorChatState;
  /** The tutor's first message while the conversation is empty. */
  greeting: string;
  /** Quick replies under the greeting: one tap for the questions learners ask most; shown only while the conversation is empty. */
  chips: readonly string[];
  /** Under the title: what the tutor sees. */
  subtitle: string;
  /** Without a key, after "Peça ajuda ao seu agente…": what the copied text carries. */
  agentSees: string;
  /** Shows a close button in the header (the review's panel). */
  onClose?: () => void;
  /** The ready text for the learner's own agent (Claude, ChatGPT…), built when copied. */
  handoffText: () => string;
  /** The composer's text, kept by the screen so "Perguntar ao tutor" can fill it and switching tabs keeps it. */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Changes whenever the chat is shown, to move the focus to the composer. */
  focusKey?: number;
  className?: string;
}

/**
 * "Tutor": a chat about this exercise (or an answered review question) on the learner's own AI key, in a panel of
 * its own (the Tutor tab of an exercise; a side panel or bottom sheet in the review): a header, the messages scrolling on their own and the composer pinned at
 * the bottom. Replies stream in, can be stopped, and use the prompt's light Markdown (never HTML).
 */
export function TutorChat({ chat, greeting, chips, subtitle, agentSees, onClose, handoffText, draft, onDraftChange, focusKey, className }: TutorChatProps) {
  const connected = Boolean(chat.settings);
  // A reply arriving or the summary being written: the composer waits, and its stop button stops either.
  const busy = chat.streaming !== null || chat.summary?.status === 'working';
  const composer = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [atBottom, setAtBottom] = useState(true);

  // After the click that opened the chat has settled (it would take the focus back to the tab or button). The caret
  // goes to the end, so a prefilled draft ("Não entendi este trecho: …") is ready to be continued.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const element = composer.current;
      if (!element) return;
      element.focus({ preventScroll: true });
      element.setSelectionRange(element.value.length, element.value.length);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [focusKey, connected]);

  // New content follows only when the learner is already at the end; otherwise the "↓" button shows.
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && following.current) element.scrollTop = element.scrollHeight;
  }, [chat.turns, chat.streaming, chat.error, chat.note, chat.settings, chat.summary]);

  // The panel shrinking (the on-screen keyboard opening) keeps the latest message in view.
  useEffect(() => {
    const element = scroller.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (following.current) element.scrollTop = element.scrollHeight;
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  function onScroll() {
    const element = scroller.current;
    if (!element) return;
    const near = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM;
    following.current = near;
    setAtBottom(near);
  }

  function toBottom() {
    const element = scroller.current;
    if (!element) return;
    following.current = true;
    setAtBottom(true);
    element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
  }

  function send(text: string) {
    if (!text.trim() || busy || !connected) return;
    following.current = true;
    chat.send(text);
    onDraftChange('');
  }

  function summarize() {
    if (!chat.canSummarize) return;
    following.current = true;
    void chat.summarize();
  }

  const title = <h2 className="text-base leading-[1.3] font-bold">Tutor</h2>;

  return (
    <div className={cn('flex h-full min-h-0 flex-col', className)}>
      <header className="flex flex-none items-center gap-3 border-b border-border px-4 py-3">
        <TutorAvatar size="md" />
        <div className="flex min-w-0 flex-1 flex-col">
          {title}
          <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <TutorMenu chat={chat} onSummarize={summarize} />
        {onClose && (
          <Button variant="ghost" size="icon" className="-mr-2 flex-none rounded-full text-muted-foreground" aria-label="Fechar o tutor" onClick={onClose}>
            <X size={20} />
          </Button>
        )}
      </header>

      <div className="relative min-h-0 flex-1">
        <div ref={scroller} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-4">
          {/* Short conversations sit at the bottom, next to the composer, like any chat. */}
          <ol
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-label="Conversa com o tutor"
            className="flex min-h-full flex-col justify-end py-4"
          >
            <Messages
              chat={chat}
              greeting={greeting}
              chips={chips}
              agentSees={agentSees}
              handoffText={handoffText}
              onQuickReply={send}
              onSummarize={summarize}
            />
          </ol>
        </div>
        <AnimatePresence>
          {!atBottom && (
            <motion.button
              type="button"
              onClick={toBottom}
              aria-label="Ir para a última mensagem"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1, transition: POP }}
              exit={{ opacity: 0, scale: 0.8, transition: EXIT }}
              className="absolute bottom-3 left-1/2 grid size-10 -translate-x-1/2 place-items-center rounded-full border border-border bg-raised text-foreground shadow-float transition-[border-color] duration-200 ease-lume hover:border-muted-foreground"
            >
              <ArrowDown size={18} aria-hidden />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <Composer
        ref={composer}
        draft={draft}
        onDraftChange={onDraftChange}
        connected={connected}
        busy={busy}
        onSend={() => send(draft)}
        onStop={chat.stop}
      />
    </div>
  );
}

/** The tutor speaks as Lume: the mascot, still (32 px, the smallest it is drawn). */
function TutorAvatar({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  return <LumeMascot state="oi" motion="off" size={size === 'md' ? 44 : 32} />;
}

function TutorMenu({ chat, onSummarize }: { chat: TutorChatState; onSummarize: () => void }) {
  const navigate = useNavigate();
  const model = chat.settings ? `${PROVIDERS[chat.settings.provider].label} · ${chat.settings.model}` : 'nenhuma chave conectada';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="-mr-2 flex-none rounded-full text-muted-foreground" aria-label="Opções do tutor">
          <MoreHorizontal size={20} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem disabled={!chat.canSummarize} onSelect={onSummarize}>
          <NotebookPen size={16} aria-hidden />
          Guardar o que aprendi
        </DropdownMenuItem>
        <DropdownMenuItem disabled={chat.turns.length === 0} onSelect={chat.clear}>
          <Trash2 size={16} aria-hidden />
          Limpar conversa
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled className="min-h-9">
          <span className="truncate">Modelo: {model}</span>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void navigate('/configuracoes#ia')}>
          <Settings2 size={16} aria-hidden />
          Trocar chave ou modelo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * `key` names the bubble on screen (it enters once); `contentKey` names what it shows. The typing dots, the
 * streaming reply and the finished reply share one bubble, so a reply that lands does not enter again, while its
 * content is new to screen readers and announced.
 */
type Item =
  | { kind: 'tutor'; key: string; contentKey?: string; body: ReactNode; label?: string; tone?: 'error'; hidden?: boolean }
  | { kind: 'learner'; key: string; text: string }
  | { kind: 'chips'; key: string; chips: readonly string[] }
  | { kind: 'note'; key: string; text: string }
  /** Under the tutor's messages, without a bubble: "Guardar o que aprendi" and its review card. */
  | { kind: 'aside'; key: string; body: ReactNode };

interface MessagesProps {
  chat: TutorChatState;
  greeting: string;
  chips: readonly string[];
  agentSees: string;
  handoffText: () => string;
  onQuickReply: (text: string) => void;
  onSummarize: () => void;
}

function Messages({ chat, greeting, chips, agentSees, handoffText, onQuickReply, onSummarize }: MessagesProps) {
  if (chat.settings === undefined) return null;

  const items: Item[] = [];
  if (chat.settings === null) {
    items.push({
      kind: 'tutor',
      key: 'agent',
      body: (
        <div className="flex flex-col gap-3">
          <p>Peça ajuda ao seu agente (Claude, ChatGPT…): copie o pedido e cole na conversa com ele. {agentSees}</p>
          <div className="self-start">
            {/* Built on each render, so it carries the code as it is now. */}
            <CopyButton text={handoffText()} label="Copiar pedido para o agente" />
          </div>
        </div>
      ),
    });
    items.push({
      kind: 'tutor',
      key: 'no-key',
      body: (
        <div className="flex flex-col gap-3">
          <p>
            Ou converse comigo aqui: conecte uma chave de IA em <strong>Configurações → IA no app</strong>. Ela fica só neste aparelho.
          </p>
          <Button asChild variant="secondary" size="sm" className="self-start">
            <Link to="/configuracoes#ia" className="no-underline">
              <KeyRound size={16} aria-hidden />
              Abrir IA no app
            </Link>
          </Button>
        </div>
      ),
    });
  } else if (chat.turns.length === 0 && chat.streaming === null) {
    items.push({ kind: 'tutor', key: 'greeting', body: <p>{greeting}</p> });
    if (chips.length > 0) items.push({ kind: 'chips', key: 'chips', chips });
  }

  chat.turns.forEach((turn, index) => {
    if (turn.role === 'user') items.push({ kind: 'learner', key: `t${index}`, text: turn.text });
    else items.push({ kind: 'tutor', key: `t${index}`, body: <ExercisePrompt text={turn.text} />, label: turn.stopped ? 'Resposta interrompida' : undefined });
  });

  if (chat.streaming === '') {
    items.push({ kind: 'tutor', key: `t${chat.turns.length}`, contentKey: 'typing', hidden: true, body: <TypingDots /> });
  } else if (chat.streaming) {
    // Hidden from screen readers while it grows; the finished message is announced once it lands in the list.
    items.push({ kind: 'tutor', key: `t${chat.turns.length}`, contentKey: 'streaming', hidden: true, body: <ExercisePrompt text={chat.streaming} trailing={<Caret />} /> });
  }

  if (chat.error) {
    const canRetry = chat.turns.at(-1)?.role === 'user';
    items.push({
      kind: 'tutor',
      key: 'error',
      tone: 'error',
      body: (
        <div className="flex flex-col gap-3">
          <p>{chat.error}</p>
          {canRetry && (
            <Button variant="secondary" size="sm" className="self-start" icon={<RotateCcw size={16} aria-hidden />} onClick={chat.retry}>
              Tentar de novo
            </Button>
          )}
        </div>
      ),
    });
  }
  if (chat.note) items.push({ kind: 'note', key: 'note', text: chat.note });
  items.push(...summaryItems(chat, onSummarize));

  // Mounted with the loaded conversation, so the history does not animate in; what comes after does.
  return (
    <AnimatePresence initial={false}>
      {items.map((item, index) => {
        const previous = items[index - 1];
        // 4 px inside a group of the same speaker, 16 px between groups.
        const spacing = index === 0 ? '' : previous && sameSide(previous, item) ? 'mt-1' : 'mt-4';
        const firstOfGroup = !previous || !sameSide(previous, item);
        return <Row key={item.key} item={item} className={spacing} firstOfGroup={firstOfGroup} onQuickReply={onQuickReply} />;
      })}
    </AnimatePresence>
  );
}

const side = (item: Item) => (item.kind === 'learner' || item.kind === 'chips' ? 'right' : 'left');
/** Notes and asides stand apart from the bubbles around them. */
const apart = (item: Item) => item.kind === 'note' || item.kind === 'aside';
const sameSide = (a: Item, b: Item) => side(a) === side(b) && !apart(a) && !apart(b) && b.kind !== 'chips';

/** "Guardar o que aprendi": the button after the last message, then the summary as it goes. */
function summaryItems(chat: TutorChatState, onSummarize: () => void): Item[] {
  const summary = chat.summary;
  const items: Item[] = [];
  if (summary?.status === 'working') {
    items.push({
      kind: 'tutor',
      key: 'summary-working',
      body: (
        <div className="flex flex-col gap-3">
          <p role="status">Resumindo a conversa…</p>
          <Button variant="secondary" size="sm" className="self-start" icon={<Square size={14} fill="currentColor" aria-hidden />} onClick={chat.stop}>
            Parar
          </Button>
        </div>
      ),
    });
  } else if (summary?.status === 'review') {
    items.push({ kind: 'aside', key: 'summary-review', body: <SummaryReview chat={chat} summary={summary} /> });
  } else if (summary?.status === 'empty') {
    items.push({ kind: 'note', key: 'summary-empty', text: 'Nada novo para guardar desta vez.' });
  } else if (summary?.status === 'saved') {
    items.push({ kind: 'note', key: 'summary-saved', text: 'Guardado no seu diário. O seu agente vai usar isso nas próximas perguntas e exercícios.' });
  }
  if (chat.offerSummary && !chat.error) {
    items.push({
      kind: 'aside',
      key: 'summary-offer',
      body: (
        <Button variant="ghost" size="sm" className="-ml-3 text-sm" icon={<NotebookPen size={16} aria-hidden />} onClick={onSummarize}>
          Guardar o que aprendi
        </Button>
      ),
    });
  }
  return items;
}

/**
 * The notes the tutor proposes, for the learner to edit, remove and approve. Only what they save goes to the
 * diary; the conversation stays on the device. Takes the focus when it appears, so a keyboard or a screen reader
 * lands on it.
 */
function SummaryReview({ chat, summary }: { chat: TutorChatState; summary: Extract<TutorSummary, { status: 'review' }> }) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const { notes, saving, error } = summary;
  const canSave = notes.some((note) => note.text.trim() !== '');

  useEffect(() => {
    heading.current?.focus();
  }, []);

  function update(index: number, text: string) {
    chat.editNotes(notes.map((note, at) => (at === index ? { ...note, text } : note)));
  }

  function remove(index: number) {
    chat.editNotes(notes.filter((_, at) => at !== index));
    // The removed note's button is gone: the focus goes back to the top of the card.
    heading.current?.focus();
  }

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3 rounded-2xl border border-border bg-raised p-4">
      <div className="flex flex-col gap-1">
        <h3 ref={heading} id={`${id}-title`} tabIndex={-1} className="text-base leading-[1.3] font-bold focus-visible:outline-none">
          Guardar no seu diário
        </h3>
        <p className="text-sm text-muted-foreground">
          Confira o que o tutor anotou desta conversa. Só o que você salvar vai para o diário; a conversa fica neste aparelho.
        </p>
      </div>
      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Você tirou todas as anotações.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((note, index) => (
            <NoteField key={index} id={`${id}-note-${index}`} note={note} index={index} disabled={saving} onChange={update} onRemove={remove} />
          ))}
        </ul>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={saving} disabled={!canSave} onClick={() => void chat.saveNotes(notes)}>
          Salvar no diário
        </Button>
        <Button variant="ghost" size="sm" disabled={saving} onClick={chat.dismissSummary}>
          Descartar
        </Button>
      </div>
    </section>
  );
}

interface NoteFieldProps {
  id: string;
  note: SummaryNote;
  index: number;
  disabled: boolean;
  onChange: (index: number, text: string) => void;
  onRemove: (index: number) => void;
}

function NoteField({ id, note, index, disabled, onChange, onRemove }: NoteFieldProps) {
  const label = JOURNAL_KIND_LABELS[note.kind];
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-bold text-muted-foreground">
          {label}
          {note.learnerWords && <span className="font-normal">, nas suas palavras</span>}
        </label>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mr-2 rounded-full text-muted-foreground"
          aria-label={`Tirar a anotação ${index + 1} (${label})`}
          disabled={disabled}
          onClick={() => onRemove(index)}
        >
          <X size={18} />
        </Button>
      </div>
      <div className="flex gap-1">
        {note.learnerWords && (
          <span className="pt-2 text-lg leading-6 text-muted-foreground" aria-hidden>
            “
          </span>
        )}
        <textarea
          id={id}
          rows={3}
          maxLength={TUTOR_SUMMARY_LIMITS.noteText}
          value={note.text}
          disabled={disabled}
          onChange={(event) => onChange(index, event.target.value)}
          className="min-h-11 flex-1 resize-y rounded-lg border border-input bg-background px-3 py-2 text-[0.9375rem] leading-6 transition-[border-color,box-shadow] duration-200 ease-lume focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none disabled:opacity-55"
        />
        {note.learnerWords && (
          <span className="self-end pb-2 text-lg leading-6 text-muted-foreground" aria-hidden>
            ”
          </span>
        )}
      </div>
    </li>
  );
}

/** How a message arrives: a fade and a small rise; the learner's own from the right, where it was sent. */
function entrance(item: Item): HTMLMotionProps<'li'> {
  return {
    initial: item.kind === 'learner' ? { opacity: 0, x: 16 } : { opacity: 0, y: 8 },
    animate: { opacity: 1, x: 0, y: 0, transition: POP },
    exit: { opacity: 0, transition: EXIT },
  };
}

function Row({ item, className, firstOfGroup, onQuickReply }: { item: Item; className: string; firstOfGroup: boolean; onQuickReply: (text: string) => void }) {
  if (item.kind === 'learner') {
    return (
      <motion.li {...entrance(item)} className={cn('flex justify-end', className)}>
        <p className="max-w-[80%] rounded-2xl rounded-br-md bg-primary/15 px-4 py-2.5 whitespace-pre-wrap wrap-anywhere">
          <span className="sr-only">Você: </span>
          {item.text}
        </p>
      </motion.li>
    );
  }
  if (item.kind === 'chips') {
    return (
      <motion.li {...entrance(item)} className={cn('mt-3 flex flex-col items-end gap-2', className)}>
        <span className="sr-only">Perguntas rápidas:</span>
        {item.chips.map((chip, index) => (
          <motion.button
            key={chip}
            type="button"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { ...POP, delay: 0.08 + index * 0.06 } }}
            onClick={() => onQuickReply(chip)}
            className="min-h-11 rounded-full border border-primary/45 px-4 text-sm font-semibold text-primary transition-[background-color,border-color] duration-200 ease-lume hover:border-primary hover:bg-accent"
          >
            {chip}
          </motion.button>
        ))}
      </motion.li>
    );
  }
  if (item.kind === 'note') {
    return (
      <motion.li {...entrance(item)} className={cn('pl-9 text-sm text-muted-foreground', className)}>
        {item.text}
      </motion.li>
    );
  }
  if (item.kind === 'aside') {
    return (
      <motion.li {...entrance(item)} className={cn('pl-9', className)}>
        {item.body}
      </motion.li>
    );
  }
  return (
    <motion.li {...entrance(item)} className={cn('flex items-start gap-2', className)} aria-hidden={item.hidden || undefined}>
      {firstOfGroup ? <TutorAvatar /> : <span className="w-8 flex-none" aria-hidden />}
      <div className="flex max-w-[calc(100%-2.25rem)] min-w-0 flex-col items-start gap-1">
        <div
          key={item.contentKey ?? item.key}
          className={cn(
            'max-w-full min-w-0 rounded-2xl rounded-bl-md bg-raised px-4 py-2.5 text-[0.9375rem] [&_pre]:text-[0.8125rem]',
            item.tone === 'error' && 'border border-mastery-red/45 bg-mastery-red/8',
          )}
        >
          <span className="sr-only">Tutor: </span>
          {item.body}
        </div>
        {item.label && <span className="pl-1 text-xs text-muted-foreground">{item.label}</span>}
      </div>
    </motion.li>
  );
}

function TypingDots() {
  return (
    <span className="flex h-6 items-center gap-1" aria-label="O tutor está escrevendo">
      {[0, 160, 320].map((delay) => (
        <span key={delay} className="size-2 animate-typing-dot rounded-full bg-muted-foreground" style={{ animationDelay: `${delay}ms` }} />
      ))}
    </span>
  );
}

function Caret() {
  return <span className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[0.2em] animate-caret bg-primary" aria-hidden />;
}

interface ComposerProps {
  ref: Ref<HTMLTextAreaElement>;
  draft: string;
  onDraftChange: (draft: string) => void;
  connected: boolean;
  busy: boolean;
  onSend: () => void;
  onStop: () => void;
}

/** Grows from one line to six, then scrolls. */
const MAX_COMPOSER_HEIGHT = 6 * 24;

function Composer({ ref, draft, onDraftChange, connected, busy, onSend, onStop }: ComposerProps) {
  const textarea = useRef<HTMLTextAreaElement | null>(null);
  // On touch screens Enter breaks the line and only the button sends, as in phone chat apps.
  const enterSends = useMediaQuery('(pointer: fine)');

  useLayoutEffect(() => {
    const element = textarea.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight, MAX_COMPOSER_HEIGHT)}px`;
  }, [draft]);

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!enterSends) return;
    // Shift+Enter breaks the line; Ctrl/Cmd+Enter stays the editor's "run tests".
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!busy) onSend();
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!busy) onSend();
  }

  return (
    <form className="flex-none border-t border-border px-3 pt-3 pb-3" onSubmit={submit}>
      <div
        className={cn(
          'flex items-end gap-2 rounded-3xl border border-border bg-raised py-1 pr-1 pl-4 transition-[border-color] duration-200 ease-lume focus-within:border-primary/60',
          !connected && 'opacity-60',
        )}
      >
        <label className="sr-only" htmlFor="tutor-message">
          Mensagem para o tutor
        </label>
        <textarea
          ref={(element) => {
            textarea.current = element;
            if (typeof ref === 'function') ref(element);
            else if (ref) ref.current = element;
          }}
          id="tutor-message"
          rows={1}
          maxLength={TUTOR_MESSAGE_MAX}
          value={draft}
          disabled={!connected}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder={connected ? 'Pergunte ao tutor…' : 'Conecte uma chave para conversar aqui'}
          className="min-h-11 flex-1 resize-none self-center bg-transparent py-2.5 text-base leading-6 placeholder:text-placeholder focus-visible:outline-none disabled:cursor-not-allowed"
        />
        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Parar a resposta"
            className="grid size-11 flex-none place-items-center rounded-full bg-foreground text-background transition-opacity duration-200 hover:opacity-90"
          >
            <Square size={16} fill="currentColor" aria-hidden />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!connected || !draft.trim()}
            aria-label="Enviar"
            className="grid size-11 flex-none place-items-center rounded-full bg-primary text-primary-foreground transition-opacity duration-200 hover:opacity-90 disabled:opacity-35"
          >
            <ArrowUp size={20} aria-hidden />
          </button>
        )}
      </div>
      {draft.length > TUTOR_MESSAGE_MAX - 100 && (
        <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">
          {draft.length}/{TUTOR_MESSAGE_MAX}
        </p>
      )}
    </form>
  );
}
