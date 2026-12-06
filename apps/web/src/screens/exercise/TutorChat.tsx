import { TUTOR_MESSAGE_MAX } from '@lume/core';
import { ArrowUp, KeyRound, Square, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CopyButton } from '../../components/CopyButton';
import { Notice } from '../../components/Status';
import { PROVIDERS } from '../../tutor/providers';
import { ExercisePrompt } from './ExercisePrompt';
import type { TutorChat as TutorChatState } from './useTutorChat';

/** One tap for the questions learners ask most. */
const TUTOR_CHIPS = ['Não sei por onde começar', 'Por que este teste falha?', 'Explica o erro do console'] as const;

interface TutorChatProps {
  chat: TutorChatState;
  /** The ready text for the learner's own agent (Claude, ChatGPT…), built when copied. */
  handoffText: () => string;
  /** Cloud mode: the learner's connected agent reads the exercise and the saved code by itself. */
  agentSeesExercise: boolean;
  /** Height of the message list: the phone's sheet and the desktop panel differ. */
  listClassName?: string;
}

/**
 * "Ajuda do tutor": the conversation about this exercise on the learner's own AI key. Replies stream in, can be
 * stopped, and are shown with the same light Markdown as the prompt (never as HTML).
 */
export function TutorChat({ chat, handoffText, agentSeesExercise, listClassName }: TutorChatProps) {
  if (chat.settings === undefined) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (chat.settings === null) return <NoKey handoffText={handoffText} agentSeesExercise={agentSeesExercise} />;
  return <Conversation chat={chat} listClassName={listClassName} />;
}

/**
 * No key in the app: the main way is the learner's own agent. Connected (cloud), it already sees the exercise and
 * the saved code; in local mode it sees nothing, so the copied text carries all of it. The key comes second.
 */
function NoKey({ handoffText, agentSeesExercise }: { handoffText: () => string; agentSeesExercise: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {agentSeesExercise ? (
        <p>
          Abra seu agente (Claude, ChatGPT…) e peça: <strong>“me ajuda no exercício que estou fazendo no Lume”</strong>. Ele já vê seu código,
          os testes e as dicas.
        </p>
      ) : (
        <p>
          Peça ajuda ao seu agente (Claude, ChatGPT…): copie o texto abaixo e cole na conversa. Ele leva o enunciado, os testes, o seu
          código e o último resultado.
        </p>
      )}
      {/* Built on each render, so it carries the code as it is now. */}
      <CopyButton text={handoffText()} label={agentSeesExercise ? 'Copiar pedido para o agente' : 'Copiar texto para o agente'} />
      <div className="flex flex-col gap-3 border-t border-border pt-3">
        <p className="text-sm text-muted-foreground">
          Ou converse aqui mesmo: conecte uma chave de IA sua em <strong className="text-foreground">Perfil → IA no app</strong>. Ela fica só
          neste aparelho.
        </p>
        <Button asChild variant="ghost" size="sm" className="-ml-3 self-start">
          <Link to="/perfil#ia" className="no-underline">
            <KeyRound size={16} aria-hidden />
            Abrir IA no app
          </Link>
        </Button>
      </div>
    </div>
  );
}

function Conversation({ chat, listClassName }: { chat: TutorChatState; listClassName?: string }) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLOListElement>(null);
  const busy = chat.streaming !== null;
  const provider = PROVIDERS[chat.settings!.provider];

  // Follow the reply as it arrives, like any chat.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.turns.length, chat.streaming, chat.error, chat.note]);

  function submit(text = draft) {
    if (!text.trim() || busy) return;
    chat.send(text);
    setDraft('');
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends, Shift+Enter breaks the line; Ctrl/Cmd+Enter stays the editor's "run tests".
    if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
        <span className="truncate">
          {provider.label} · <span className="font-mono">{chat.settings!.model}</span>
        </span>
        {chat.turns.length > 0 && (
          <Button variant="ghost" size="sm" className="-mr-3 flex-none text-muted-foreground" icon={<Trash2 size={16} aria-hidden />} onClick={chat.clear}>
            Limpar conversa
          </Button>
        )}
      </div>

      <ol
        ref={listRef}
        role="log"
        aria-label="Conversa com o tutor"
        aria-busy={busy}
        className={cn('flex max-h-[min(50dvh,420px)] min-h-24 flex-col gap-3 overflow-y-auto overscroll-contain', listClassName)}
      >
        {chat.turns.length === 0 && !busy && (
          <li className="text-sm text-muted-foreground">
            Pergunte o que quiser sobre este exercício. O tutor vê o enunciado, os testes, o seu código e o último resultado, e ajuda com
            perguntas, sem entregar a resposta.
          </li>
        )}
        {chat.turns.map((turn, index) => (
          <Message key={index} role={turn.role} text={turn.text} stopped={turn.stopped} />
        ))}
        {busy && <Message role="assistant" text={chat.streaming!} pending />}
      </ol>

      {chat.note && <p className="text-sm text-muted-foreground">{chat.note}</p>}
      {chat.error && <Notice tone="error">{chat.error}</Notice>}

      {!busy && (
        // One row that scrolls sideways on phones, so the chips do not push the message box out of the sheet.
        <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" aria-label="Perguntas rápidas">
          {TUTOR_CHIPS.map((chip) => (
            <li key={chip}>
              <button
                type="button"
                onClick={() => submit(chip)}
                className="min-h-11 rounded-full border border-border bg-card px-3 py-2 text-left text-sm font-semibold whitespace-nowrap text-foreground transition-[border-color] duration-200 ease-lume hover:border-muted-foreground"
              >
                {chip}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <label className="sr-only" htmlFor="tutor-message">
          Mensagem para o tutor
        </label>
        <textarea
          id="tutor-message"
          rows={2}
          maxLength={TUTOR_MESSAGE_MAX}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Pergunte ao tutor…"
          className="min-h-12 flex-1 resize-none rounded-lg border border-input bg-background px-4 py-3 text-base transition-[border-color,box-shadow] duration-200 ease-lume placeholder:text-placeholder focus-visible:border-primary focus-visible:shadow-[0_0_0_3px_var(--accent)] focus-visible:outline-none"
        />
        {busy ? (
          <Button type="button" variant="secondary" size="icon" onClick={chat.stop} aria-label="Parar a resposta">
            <Square size={18} />
          </Button>
        ) : (
          <Button type="submit" size="icon" disabled={!draft.trim()} aria-label="Enviar">
            <ArrowUp size={20} />
          </Button>
        )}
      </form>
      {draft.length > TUTOR_MESSAGE_MAX - 100 && (
        <p className="-mt-2 text-right text-xs text-muted-foreground tabular-nums">
          {draft.length}/{TUTOR_MESSAGE_MAX}
        </p>
      )}
    </div>
  );
}

function Message({ role, text, stopped, pending }: { role: 'user' | 'assistant'; text: string; stopped?: boolean; pending?: boolean }) {
  if (role === 'user') {
    return (
      <li className="max-w-[85%] self-end rounded-xl rounded-br-sm bg-accent px-4 py-2 whitespace-pre-wrap">
        <span className="sr-only">Você: </span>
        {text}
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-1 rounded-xl rounded-bl-sm border border-border bg-card px-4 py-3 text-[0.9375rem] [&_pre]:text-[0.8125rem]">
      <span className="sr-only">Tutor: </span>
      {pending && !text ? (
        <span className="text-sm text-muted-foreground" role="status">
          Pensando…
        </span>
      ) : (
        <ExercisePrompt text={text} />
      )}
      {stopped && <span className="text-xs text-muted-foreground">(resposta interrompida)</span>}
    </li>
  );
}
