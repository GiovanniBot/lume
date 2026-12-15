import {
  buildSummaryTurns,
  buildTutorTurns,
  parseSummaryNotes,
  SummaryParseError,
  TUTOR_CONTEXT_LIMITS,
  TUTOR_MESSAGE_MAX,
  TUTOR_SUMMARY_SYSTEM_PROMPT,
  type Profile,
  type SummaryNote,
  type TutorContextTag,
  type TutorJournalNote,
} from '@lume/core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UserFacingError } from '../../data/DataStore';
import { useStore } from '../../data/storeContext';
import { clearChat, loadAiSettings, loadChat, saveChat, type AiSettings, type StoredTurn } from '../../tutor/aiSettings';
import { PROVIDERS, TutorError, TUTOR_ERROR_TEXT, type ChatEnd } from '../../tutor/providers';

export type TutorProfile = Pick<Profile, 'displayName' | 'learningProfile' | 'interests'>;

/** The exercise or the question as it is now, for the tutor; `journal`: the diary notes about its concept. */
export type TutorContextBuilder = (profile: TutorProfile | null, journal?: readonly TutorJournalNote[]) => string;

/**
 * "Guardar o que aprendi": the tutor reading the conversation (`working`), its notes for the learner to review
 * (`upTo`: the turns it read), nothing worth keeping (`empty`) or the notes saved to the diary (`saved`).
 */
export type TutorSummary =
  | { status: 'working' }
  | { status: 'review'; notes: SummaryNote[]; upTo: number; saving: boolean; error: string | null }
  | { status: 'empty' }
  | { status: 'saved' };

export interface TutorChat {
  /** `undefined` while loading; `null` without a key. */
  settings: AiSettings | null | undefined;
  turns: StoredTurn[];
  /** The reply arriving now, `null` when nothing is streaming. */
  streaming: string | null;
  error: string | null;
  /** Something to say under the last reply (cut short, declined). */
  note: string | null;
  profile: TutorProfile | null;
  /** "Guardar o que aprendi", `null` when nothing is happening. */
  summary: TutorSummary | null;
  /** The conversation can be summarized now: a key, nothing arriving, and enough of a conversation. */
  canSummarize: boolean;
  /** …and it has turns the last summary did not read: the button under the last message shows. */
  offerSummary: boolean;
  /** Asks the tutor for notes on the conversation; resolves to them (empty when there are none, or on a stop or an error). */
  summarize: () => Promise<SummaryNote[]>;
  /** The learner editing the proposed notes. */
  editNotes: (notes: SummaryNote[]) => void;
  /** "Salvar no diário": the approved notes go to the diary; the conversation stays on the device. */
  saveNotes: (notes: readonly SummaryNote[]) => Promise<void>;
  /** "Descartar", or closing a notice. */
  dismissSummary: () => void;
  send: (message: string) => void;
  /** After an error: sends the learner's last message again (it is still the last turn). */
  retry: () => void;
  stop: () => void;
  clear: () => void;
}

const END_NOTES: Partial<Record<ChatEnd, string>> = {
  max_tokens: 'A resposta foi cortada por ser longa demais. Peça para o tutor continuar ou resumir.',
  refusal: 'O provedor não quis responder a essa mensagem. Tente perguntar de outro jeito.',
};

const SUMMARY_ERROR = 'Não deu para resumir a conversa agora. Tente de novo daqui a pouco.';
const SAVE_ERROR = 'Não foi possível guardar agora. Confira sua conexão e tente de novo.';
/**
 * The summary is a few short notes in JSON, but models that think before answering (Gemini 2.5, OpenAI's reasoning
 * models) spend this same budget on their thinking: too small a cap cut the JSON off and the summary failed.
 */
const SUMMARY_MAX_TOKENS = 4096;
/** A reply that could not be read as notes (cut off, or not JSON) is asked for once more before giving up. */
const SUMMARY_ATTEMPTS = 2;

interface TutorChatOptions {
  /** The tag around the context (`estado_do_exercicio` by default). */
  tag?: TutorContextTag;
  /** The concept being studied: the tutor reads its diary notes, and the approved notes are saved under it. */
  conceptId?: string | null;
}

/**
 * The tutor conversation of one exercise (`chatId`: its id) or of one review question (`question:<id>`). It lives
 * in the screen (not in the panel), so closing the panel does not stop a reply. Each message is sent with the
 * exercise or the question as it is right now (`buildContext`, wrapped in `tag`, with the diary notes about
 * `conceptId`) under `systemPrompt`, and the conversation is saved on this device. "Guardar o que aprendi" asks
 * the same provider for a few notes on the conversation; only the ones the learner approves go to the diary.
 */
export function useTutorChat(
  chatId: string,
  buildContext: TutorContextBuilder,
  systemPrompt: string,
  { tag = 'estado_do_exercicio', conceptId = null }: TutorChatOptions = {},
): TutorChat {
  const store = useStore();
  const [settings, setSettings] = useState<AiSettings | null | undefined>(undefined);
  const [turns, setTurns] = useState<StoredTurn[]>([]);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [profile, setProfile] = useState<TutorProfile | null>(null);
  const [summary, setSummary] = useState<TutorSummary | null>(null);
  const [summarizedTurns, setSummarizedTurns] = useState(0);
  // Read by the saves of a reply that lands later, so they keep the count the summary left.
  const summarized = useRef(0);
  // The diary notes about the concept, tagged with the concept they were read for; `version` reloads them after a save.
  const [diary, setDiary] = useState<{ conceptId: string | null; notes: TutorJournalNote[] }>({ conceptId: null, notes: [] });
  const [diaryVersion, setDiaryVersion] = useState(0);
  const journal = useMemo(() => (diary.conceptId === conceptId ? diary.notes : []), [diary, conceptId]);
  const controller = useRef<AbortController | null>(null);
  // Bumped by "Limpar conversa": a reply still arriving for the cleared conversation is dropped.
  const generation = useRef(0);
  // The conversation on screen: a reply still arriving for an earlier question is saved there, not shown here.
  const shownChat = useRef(chatId);
  const contextRef = useRef(buildContext);
  const conceptRef = useRef(conceptId);
  useEffect(() => {
    contextRef.current = buildContext;
    conceptRef.current = conceptId;
  });

  // Another conversation (the next review question): start from empty until it loads.
  const [loadedChat, setLoadedChat] = useState(chatId);
  if (loadedChat !== chatId) {
    setLoadedChat(chatId);
    setTurns([]);
    setStreaming(null);
    setError(null);
    setNote(null);
    setSummary(null);
    setSummarizedTurns(0);
  }

  useEffect(() => {
    let active = true;
    shownChat.current = chatId;
    summarized.current = 0;
    Promise.all([loadAiSettings(), loadChat(chatId)]).then(
      ([loaded, chat]) => {
        if (!active) return;
        setSettings(loaded);
        setTurns(chat.turns);
        summarized.current = chat.summarizedTurns;
        setSummarizedTurns(chat.summarizedTurns);
      },
      () => active && setSettings(null),
    );
    // A short note on the person helps the tutor pick examples; the tutor works without it.
    store.getProfile().then(
      (loaded) => active && setProfile({ displayName: loaded.displayName, learningProfile: loaded.learningProfile, interests: loaded.interests }),
      () => undefined,
    );
    return () => {
      active = false;
      controller.current?.abort();
    };
  }, [chatId, store]);

  // What the diary already says about this concept goes with each message; the tutor works without it.
  useEffect(() => {
    if (!conceptId) return;
    let active = true;
    store.listJournal({ conceptId, limit: TUTOR_CONTEXT_LIMITS.journalEntries }).then(
      (entries) =>
        active && setDiary({ conceptId, notes: entries.map(({ kind, text, learnerWords }) => ({ kind, text, learnerWords })) }),
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [conceptId, store, diaryVersion]);

  /** Remembers on the device that the first `upTo` turns of `chat` were summarized. */
  const markSummarized = useCallback(
    (chat: readonly StoredTurn[], upTo: number) => {
      summarized.current = upTo;
      setSummarizedTurns(upTo);
      void saveChat(chatId, chat, upTo);
    },
    [chatId],
  );

  // Sends `raw` after `history` (the conversation before it).
  const ask = useCallback(
    (history: StoredTurn[], raw: string) => {
      const message = raw.trim().slice(0, TUTOR_MESSAGE_MAX);
      if (!message || !settings || controller.current) return;
      const provider = PROVIDERS[settings.provider];
      const userTurn: StoredTurn = { role: 'user', text: message, at: new Date().toISOString() };
      const withUser = [...history, userTurn];
      setTurns(withUser);
      setError(null);
      setNote(null);
      // A notice ("Guardado…") belongs to the moment; notes still under review stay.
      setSummary((current) => (current?.status === 'review' ? current : null));
      setStreaming('');
      void saveChat(chatId, withUser, summarized.current);

      const abort = new AbortController();
      controller.current = abort;
      let reply = '';
      const current = generation.current;
      const shown = () => current === generation.current && shownChat.current === chatId;
      // The summary count of this conversation, even when the reply lands after the learner moved on to another one.
      const summarizedAtSend = summarized.current;
      const summarizedNow = () => (shownChat.current === chatId ? summarized.current : summarizedAtSend);
      provider
        .streamChat({
          apiKey: settings.apiKey,
          model: settings.model,
          system: systemPrompt,
          turns: buildTutorTurns(history, message, contextRef.current(profile, journal), tag),
          signal: abort.signal,
          onText: (delta) => {
            reply += delta;
            if (shown()) setStreaming(reply);
          },
        })
        .then(
          (end) => {
            if (current !== generation.current) return;
            if (reply.trim()) {
              const next = [...withUser, { role: 'assistant' as const, text: reply, at: new Date().toISOString(), ...(end === 'stopped' ? { stopped: true } : {}) }];
              void saveChat(chatId, next, summarizedNow());
              if (shown()) setTurns(next);
            }
            if (shown()) setNote(END_NOTES[end] ?? null);
          },
          (caught: unknown) => {
            if (current !== generation.current) return;
            // Whatever streamed before the error stays visible as a cut-off reply.
            if (reply.trim()) {
              const next = [...withUser, { role: 'assistant' as const, text: reply, at: new Date().toISOString(), stopped: true }];
              void saveChat(chatId, next, summarizedNow());
              if (shown()) setTurns(next);
            }
            if (shown()) setError(caught instanceof TutorError ? caught.message : TUTOR_ERROR_TEXT.other);
          },
        )
        .finally(() => {
          if (controller.current === abort) controller.current = null;
          if (shownChat.current === chatId) setStreaming(null);
        });
    },
    [settings, chatId, profile, journal, systemPrompt, tag],
  );

  const send = useCallback((raw: string) => ask(turns, raw), [ask, turns]);

  const retry = useCallback(() => {
    const last = turns.at(-1);
    if (last?.role === 'user') ask(turns.slice(0, -1), last.text);
  }, [ask, turns]);

  const stop = useCallback(() => controller.current?.abort(), []);

  const clear = useCallback(() => {
    generation.current += 1;
    controller.current?.abort();
    // The screen empties once the device copy is gone, so a reload right after never brings it back.
    void clearChat(chatId).finally(() => {
      setTurns([]);
      setError(null);
      setNote(null);
      setSummary(null);
      summarized.current = 0;
      setSummarizedTurns(0);
    });
  }, [chatId]);

  const summarize = useCallback(async (): Promise<SummaryNote[]> => {
    if (!settings || controller.current) return [];
    const history = turns;
    const abort = new AbortController();
    controller.current = abort;
    const current = generation.current;
    const shown = () => current === generation.current && shownChat.current === chatId;
    setError(null);
    setNote(null);
    setSummary({ status: 'working' });
    const turnsToRead = buildSummaryTurns(history, contextRef.current(profile, journal));
    try {
      let notes: SummaryNote[] | null = null;
      for (let attempt = 1; notes === null; attempt++) {
        let reply = '';
        const end = await PROVIDERS[settings.provider].streamChat({
          apiKey: settings.apiKey,
          model: settings.model,
          system: TUTOR_SUMMARY_SYSTEM_PROMPT,
          turns: turnsToRead,
          maxTokens: SUMMARY_MAX_TOKENS,
          signal: abort.signal,
          onText: (delta) => {
            reply += delta;
          },
        });
        if (!shown()) return [];
        if (end === 'stopped') {
          setSummary(null);
          return [];
        }
        try {
          notes = parseSummaryNotes(reply);
        } catch (caught: unknown) {
          if (!(caught instanceof SummaryParseError) || attempt >= SUMMARY_ATTEMPTS) throw caught;
        }
      }
      if (notes.length === 0) {
        // Nothing worth keeping: the button waits for new messages.
        markSummarized(history, history.length);
        setSummary({ status: 'empty' });
      } else {
        setSummary({ status: 'review', notes, upTo: history.length, saving: false, error: null });
      }
      return notes;
    } catch (caught: unknown) {
      if (!shown()) return [];
      setSummary(null);
      setError(caught instanceof TutorError ? caught.message : SUMMARY_ERROR);
      return [];
    } finally {
      if (controller.current === abort) controller.current = null;
    }
  }, [settings, turns, chatId, profile, journal, markSummarized]);

  const editNotes = useCallback((notes: SummaryNote[]) => {
    setSummary((current) => (current?.status === 'review' ? { ...current, notes } : current));
  }, []);

  const saveNotes = useCallback(
    async (notes: readonly SummaryNote[]) => {
      if (summary?.status !== 'review' || summary.saving) return;
      const review = summary;
      const kept = notes.map((item) => ({ ...item, text: item.text.trim() })).filter((item) => item.text !== '');
      if (kept.length === 0) return;
      const current = generation.current;
      const shown = () => current === generation.current && shownChat.current === chatId;
      setSummary({ ...review, notes: [...notes], saving: true, error: null });
      try {
        const concept = conceptRef.current ?? null;
        await store.addJournalEntries(kept.map(({ kind, text, learnerWords }) => ({ conceptId: concept, kind, text, learnerWords })));
        if (!shown()) return;
        markSummarized(turns, review.upTo);
        setSummary({ status: 'saved' });
        setDiaryVersion((version) => version + 1);
      } catch (caught: unknown) {
        if (!shown()) return;
        setSummary({ ...review, notes: [...notes], saving: false, error: caught instanceof UserFacingError ? caught.message : SAVE_ERROR });
      }
    },
    [summary, chatId, store, turns, markSummarized],
  );

  const dismissSummary = useCallback(() => {
    // Discarded notes count as read: the button comes back with the next messages, the menu keeps it at hand.
    if (summary?.status === 'review' && !summary.saving) markSummarized(turns, summary.upTo);
    setSummary(null);
  }, [summary, turns, markSummarized]);

  const learnerMessages = turns.filter((turn) => turn.role === 'user').length;
  const tutorReplies = turns.filter((turn) => turn.role === 'assistant').length;
  const canSummarize =
    Boolean(settings) &&
    streaming === null &&
    summary?.status !== 'working' &&
    summary?.status !== 'review' &&
    learnerMessages >= 2 &&
    tutorReplies >= 1;
  const offerSummary = canSummarize && turns.length > summarizedTurns;

  return {
    settings,
    turns,
    streaming,
    error,
    note,
    profile,
    summary,
    canSummarize,
    offerSummary,
    summarize,
    editNotes,
    saveNotes,
    dismissSummary,
    send,
    retry,
    stop,
    clear,
  };
}
